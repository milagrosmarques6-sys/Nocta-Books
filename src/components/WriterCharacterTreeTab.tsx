import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Camera,
  Check,
  CheckCircle2,
  GitFork,
  LayoutGrid,
  Link2,
  Lock,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Unlock,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  CharacterRelation,
  CharacterSecret,
  GlossaryNote,
  RelationType,
  WritingProject,
} from '../types';
import {
  getLocalPortraitFallback,
  handleImgFallback,
  resolveSafePortraitUrl,
} from '../utils/fallbackImages';
import { getPhotorealisticBaseUrl } from '../utils/photorealisticPortrait';
import {
  autoArrangeTreePositions,
  createDefaultAttributesForGender,
  normalizeCharNameKey,
  scanManuscriptForCharactersAndTree,
} from '../utils/characterTreeDetector';
import { saveTreeStateToStorage } from '../utils/treeStorage';
import { FaceCropModal } from './FaceCropModal';

interface WriterCharacterTreeTabProps {
  novelId: string;
  novelTitle: string;
  isPublishedNovel: boolean;
  chapters: WritingProject['chapters'];
  glossary: GlossaryNote[];
  characters: CharacterProfile[];
  relations: CharacterRelation[];
  ignoredNames: string[];
  onChangeCharactersAndRelations: (
    nextCharacters: CharacterProfile[],
    nextRelations: CharacterRelation[],
  ) => void;
  onUpdateIgnoredNames: (nextIgnored: string[]) => void;
  onOpenReaderTreePreview?: () => void;
}

const QUICK_RELATION_PRESETS: Array<{ label: string; type: RelationType }> = [
  { label: 'Padre', type: 'Padres' },
  { label: 'Madre', type: 'Padres' },
  { label: 'Hijo/a', type: 'Padres' },
  { label: 'Padrastro', type: 'Padres' },
  { label: 'Madrastra', type: 'Padres' },
  { label: 'Tío/a', type: 'Padres' },
  { label: 'Abuelo/a', type: 'Padres' },
  { label: 'Hermano/a', type: 'Hermanos' },
  { label: 'Hermanastro/a', type: 'Hermanos' },
  { label: 'Mellizos', type: 'Hermanos' },
  { label: 'Pareja', type: 'Pareja' },
  { label: 'Prometido/a', type: 'Pareja' },
  { label: 'Esposo/a', type: 'Pareja' },
  { label: 'Amante secreto', type: 'Pareja' },
  { label: 'Mejor amigo/a', type: 'Aliados' },
  { label: 'Aliado/a', type: 'Aliados' },
  { label: 'Tutor/a', type: 'Aliados' },
  { label: 'Guardia', type: 'Aliados' },
  { label: 'Rival', type: 'Rivales' },
  { label: 'Enemigo/a', type: 'Rivales' },
];

const RELATION_CATEGORIES: Array<{ type: RelationType; hint: string }> = [
  { type: 'Padres', hint: 'Linaje / Padres / Hijos (nivel superior e inferior)' },
  { type: 'Hermanos', hint: 'Hermanos / Mellizos / Primos' },
  { type: 'Pareja', hint: 'Pareja / Prometidos / Esposos / Amante' },
  { type: 'Aliados', hint: 'Mejor amigo/a / Aliado / Tutor / Guardia' },
  { type: 'Rivales', hint: 'Rival / Enemigo (línea punteada)' },
];

export const WriterCharacterTreeTab: React.FC<WriterCharacterTreeTabProps> = ({
  novelId,
  novelTitle,
  isPublishedNovel,
  chapters,
  glossary,
  characters,
  relations,
  ignoredNames,
  onChangeCharactersAndRelations,
  onUpdateIgnoredNames,
  onOpenReaderTreePreview,
}) => {
  const [selectedCharId, setSelectedCharId] = useState<string>(
    () => characters[0]?.id ?? '',
  );
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [layoutSavedFeedback, setLayoutSavedFeedback] = useState(false);
  const [showNewCharForm, setShowNewCharForm] = useState(false);

  // Nuevo personaje manual
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Personaje principal');
  const [newGender, setNewGender] = useState<'Mujer' | 'Hombre'>('Mujer');
  const [newAge, setNewAge] = useState('25');

  // Conectar relación manual (barra rápida + modal de creación/edición total)
  const [relFromId, setRelFromId] = useState<string>('');
  const [relToId, setRelToId] = useState<string>('');
  const [relType, setRelType] = useState<RelationType>('Hermanos');
  const [relLabel, setRelLabel] = useState<string>('Hermano/a');
  const [relationModal, setRelationModal] = useState<{
    mode: 'create' | 'edit';
    relId?: string;
    fromId: string;
    toId: string;
    type: RelationType;
    label: string;
    isSecret: boolean;
  } | null>(null);

  // Secretos con candado por capítulo
  const [secretChapter, setSecretChapter] = useState<number>(1);
  const [secretTitle, setSecretTitle] = useState('');
  const [secretDesc, setSecretDesc] = useState('');

  // Subida y recorte de cara
  const [cropTarget, setCropTarget] = useState<{
    characterId: string;
    characterName: string;
    file: File;
  } | null>(null);
  const uploadTargetCharIdRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Confirmaciones sin window.confirm
  const [pendingDeleteChar, setPendingDeleteChar] = useState<CharacterProfile | null>(null);
  const [showClearTreeConfirm, setShowClearTreeConfirm] = useState(false);

  // Arrastre fluido con GPU (translate3d sin re-renderizar SVG ni la app en cada píxel)
  const treeStageRef = useRef<HTMLDivElement | null>(null);
  const dragNodeRef = useRef<{
    charId: string;
    el: HTMLDivElement;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    currentDx: number;
    currentDy: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (characters.length === 0) {
      if (selectedCharId) setSelectedCharId('');
      return;
    }
    if (!characters.some((c) => c.id === selectedCharId)) {
      setSelectedCharId(characters[0].id);
    }
  }, [characters, selectedCharId]);

  useEffect(() => {
    if (characters.length < 2) {
      setRelFromId('');
      setRelToId('');
      return;
    }
    if (!characters.some((c) => c.id === relFromId)) {
      setRelFromId(characters[0].id);
    }
    if (!characters.some((c) => c.id === relToId) || relToId === relFromId) {
      const other = characters.find((c) => c.id !== (relFromId || characters[0].id));
      setRelToId(other?.id ?? characters[1].id);
    }
  }, [characters, relFromId, relToId]);

  const selectedChar = useMemo(
    () => characters.find((c) => c.id === selectedCharId) ?? characters[0] ?? null,
    [characters, selectedCharId],
  );

  const showTempMessage = (msg: string) => {
    setScanMessage(msg);
    window.setTimeout(() => {
      setScanMessage((prev) => (prev === msg ? null : prev));
    }, 5500);
  };

  const handleManualDetect = () => {
    const glossaryCharTerms = glossary
      .filter((g) => g.category === 'Linaje' || /^[A-ZÁÉÍÓÚÑ]/.test(g.term.trim()))
      .map((g) => g.term);

    const res = scanManuscriptForCharactersAndTree({
      novelId,
      chapters: chapters.map((c) => ({
        id: c.id,
        number: c.number,
        title: c.title,
        content: c.content,
      })),
      existingCharacters: characters,
      existingRelations: relations,
      glossaryCharacterTerms: glossaryCharTerms,
      ignoredNames,
      rearrangePositions: characters.length === 0,
    });

    onChangeCharactersAndRelations(res.characters, res.relations);
    if (res.characters.length > 0 && !selectedCharId) {
      setSelectedCharId(res.characters[0].id);
    }

    if (res.addedCharactersCount === 0 && res.addedRelationsCount === 0) {
      if (res.characters.length === 0) {
        showTempMessage(
          'No encontramos nombres ni vínculos nuevos. Probá escribir frases como «su hermano Mateo» o «Camila es hija de Roberto», o agregá un personaje manualmente.',
        );
      } else {
        showTempMessage(
          `El árbol está actualizado: ${res.characters.length} personaje(s) y ${res.relations.length} vínculo(s).`,
        );
      }
    } else {
      showTempMessage(
        `✨ Detectado del texto: +${res.addedCharactersCount} personaje(s) y +${res.addedRelationsCount} vínculo(s) conectados con líneas doradas.`,
      );
    }
  };

  const handleArrangeTree = () => {
    if (characters.length === 0) return;
    const arranged = autoArrangeTreePositions(characters, relations);
    onChangeCharactersAndRelations(arranged, relations);
    showTempMessage('Árbol genealógico ordenado automáticamente.');
  };

  const handleSaveLayoutExplicit = () => {
    saveTreeStateToStorage(novelId, {
      characters,
      relations,
      ignoredNames,
    });
    onChangeCharactersAndRelations(characters, relations);
    setLayoutSavedFeedback(true);
    window.setTimeout(() => {
      setLayoutSavedFeedback(false);
    }, 4500);
  };

  const handleCreateCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;

    const attrs = createDefaultAttributesForGender(newGender, characters.length);
    const basePortrait = getPhotorealisticBaseUrl(attrs, cleanName, characters.length);
    const parsedAge = Math.max(1, Math.min(120, Number(newAge) || 25));

    const newChar: CharacterProfile = {
      id: `char_manual_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      novelId,
      name: cleanName,
      role: newRole.trim() || 'Personaje',
      age: parsedAge,
      height: newGender === 'Hombre' ? '1,80 m' : '1,68 m',
      personality: 'Ficha creada desde Escribir · Personajes y Árbol.',
      portraitUrl: basePortrait,
      profilePortraitUrl: basePortrait,
      attributes: attrs,
      secrets: [],
      position: {
        x: 150 + (characters.length % 4) * 165,
        y: 120 + Math.floor(characters.length / 4) * 165,
      },
    };

    const nextChars = [...characters, newChar];
    onChangeCharactersAndRelations(nextChars, relations);
    setSelectedCharId(newChar.id);
    setNewName('');
    setShowNewCharForm(false);
    showTempMessage(`«${cleanName}» sumado al árbol. Ya podés subir su foto de rostro.`);
  };

  const handleAddRelation = () => {
    if (!relFromId || !relToId || relFromId === relToId) return;
    const cleanLabel = relLabel.trim() || relType;
    const duplicate = relations.some(
      (r) =>
        (r.label || r.type).trim().toLowerCase() === cleanLabel.toLowerCase() &&
        ((r.fromId === relFromId && r.toId === relToId) ||
          (r.fromId === relToId && r.toId === relFromId)),
    );
    if (duplicate) {
      showTempMessage('Ese vínculo exacto ya existe. Tocá la línea dorada en el árbol para editarlo.');
      return;
    }
    const newRel: CharacterRelation = {
      id: `rel_manual_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      fromId: relFromId,
      toId: relToId,
      type: relType,
      label: cleanLabel,
    };
    const nextRels = [...relations, newRel];
    onChangeCharactersAndRelations(characters, nextRels);
    showTempMessage(`Vínculo «${cleanLabel}» conectado en el árbol.`);
  };

  const openCreateRelationModal = () => {
    if (characters.length < 2) {
      showTempMessage('Necesitás al menos 2 personajes en el árbol para crear un vínculo.');
      return;
    }
    const defaultFrom = selectedChar?.id || characters[0].id;
    const defaultTo =
      characters.find((c) => c.id !== defaultFrom)?.id ?? characters[1].id;
    setRelationModal({
      mode: 'create',
      fromId: defaultFrom,
      toId: defaultTo,
      type: 'Aliados',
      label: 'Mejor amigo/a',
      isSecret: false,
    });
  };

  const openEditRelationModal = (rel: CharacterRelation) => {
    setRelationModal({
      mode: 'edit',
      relId: rel.id,
      fromId: rel.fromId,
      toId: rel.toId,
      type: rel.type,
      label: rel.label || rel.type,
      isSecret: Boolean(rel.isSecret),
    });
  };

  const handleSaveRelationModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!relationModal) return;
    if (!relationModal.fromId || !relationModal.toId || relationModal.fromId === relationModal.toId) {
      return;
    }
    const cleanLabel = relationModal.label.trim() || relationModal.type;
    let nextRels: CharacterRelation[];
    if (relationModal.mode === 'edit' && relationModal.relId) {
      nextRels = relations.map((r) =>
        r.id === relationModal.relId
          ? {
              ...r,
              fromId: relationModal.fromId,
              toId: relationModal.toId,
              type: relationModal.type,
              label: cleanLabel,
              isSecret: relationModal.isSecret,
              secretUnlocked: relationModal.isSecret ? r.secretUnlocked : undefined,
            }
          : r,
      );
      showTempMessage(`Vínculo actualizado a «${cleanLabel}» ✓`);
    } else {
      const newRel: CharacterRelation = {
        id: `rel_manual_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        fromId: relationModal.fromId,
        toId: relationModal.toId,
        type: relationModal.type,
        label: cleanLabel,
        isSecret: relationModal.isSecret,
        secretUnlocked: false,
      };
      nextRels = [...relations, newRel];
      showTempMessage(`Vínculo «${cleanLabel}» conectado en el árbol ✓`);
    }

    onChangeCharactersAndRelations(characters, nextRels);
    setRelationModal(null);
  };

  const handleRemoveRelation = (relId: string) => {
    const nextRels = relations.filter((r) => r.id !== relId);
    onChangeCharactersAndRelations(characters, nextRels);
    if (relationModal?.relId === relId) {
      setRelationModal(null);
    }
  };

  const handleTriggerPhotoUpload = (charId: string) => {
    uploadTargetCharIdRef.current = charId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetCharIdRef.current;
    if (!file || !targetId) return;
    const targetChar = characters.find((c) => c.id === targetId);
    if (!targetChar) return;
    setCropTarget({
      characterId: targetChar.id,
      characterName: targetChar.name,
      file,
    });
  };

  const handleUpdateSelectedCharField = (
    patch: Partial<Pick<CharacterProfile, 'name' | 'role' | 'age' | 'height' | 'personality'>>,
  ) => {
    if (!selectedChar) return;
    const nextChars = characters.map((c) =>
      c.id === selectedChar.id ? { ...c, ...patch } : c,
    );
    onChangeCharactersAndRelations(nextChars, relations);
  };

  const handleAddSecret = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChar || !secretTitle.trim()) return;
    const newSecret: CharacterSecret = {
      id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      unlockChapter: Math.max(1, secretChapter || 1),
      title: secretTitle.trim(),
      description:
        secretDesc.trim() || 'Secreto revelado al avanzar en la lectura.',
    };
    const nextChars = characters.map((c) =>
      c.id === selectedChar.id
        ? { ...c, secrets: [...(c.secrets ?? []), newSecret] }
        : c,
    );
    onChangeCharactersAndRelations(nextChars, relations);
    setSecretTitle('');
    setSecretDesc('');
    showTempMessage(
      `Secreto con candado agregado (se desbloquea en Capítulo ${newSecret.unlockChapter}).`,
    );
  };

  const handleRemoveSecret = (secretId: string) => {
    if (!selectedChar) return;
    const nextChars = characters.map((c) =>
      c.id === selectedChar.id
        ? { ...c, secrets: (c.secrets ?? []).filter((s) => s.id !== secretId) }
        : c,
    );
    onChangeCharactersAndRelations(nextChars, relations);
  };

  const handleToggleCharacterSecret = (charId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const nextChars = characters.map((c) => {
      if (c.id === charId) {
        const nextIsSecret = !c.isSecret;
        return {
          ...c,
          isSecret: nextIsSecret,
          secretUnlocked: nextIsSecret ? c.secretUnlocked : undefined,
        };
      }
      return c;
    });
    onChangeCharactersAndRelations(nextChars, relations);
    const target = characters.find((c) => c.id === charId);
    if (target) {
      showTempMessage(
        target.isSecret
          ? `«${target.name}» ya no es secreto (visible para lectoras).`
          : `«${target.name}» marcado como secreto / anti-spoiler (oculto para lectoras).`,
      );
    }
  };

  const handleConfirmDeleteCharacter = () => {
    if (!pendingDeleteChar) return;
    const target = pendingDeleteChar;
    setPendingDeleteChar(null);

    const targetKey = normalizeCharNameKey(target.name);
    const alreadyIgnored = ignoredNames.some((n) => normalizeCharNameKey(n) === targetKey);
    const nextIgnored =
      targetKey && !alreadyIgnored ? [...ignoredNames, target.name.trim()] : ignoredNames;
    if (nextIgnored !== ignoredNames) {
      onUpdateIgnoredNames(nextIgnored);
    }

    const nextChars = characters.filter((c) => c.id !== target.id);
    const nextRels = relations.filter(
      (r) => r.fromId !== target.id && r.toId !== target.id,
    );
    onChangeCharactersAndRelations(nextChars, nextRels);
    showTempMessage(
      `«${target.name}» fue quitado del árbol y no volverá a crearse al detectar texto.`,
    );
  };

  const handleConfirmClearTree = () => {
    setShowClearTreeConfirm(false);
    setPendingDeleteChar(null);
    setSelectedCharId('');
    onChangeCharactersAndRelations([], []);
    showTempMessage('Árbol vaciado por completo. Ya podés empezar limpio desde cero.');
  };

  const getCharRelationsSummary = (charId: string): string[] => {
    const badges: string[] = [];
    for (const rel of relations) {
      if (rel.fromId === charId) {
        const other = characters.find((c) => c.id === rel.toId);
        if (other) badges.push(`${rel.label || rel.type} → ${other.name}`);
      } else if (rel.toId === charId) {
        const other = characters.find((c) => c.id === rel.fromId);
        if (other) badges.push(`${rel.label || rel.type} · ${other.name}`);
      }
    }
    return badges;
  };

  // Arrastre fluido en GPU con translate3d; guarda posición solo al soltar
  const handleNodePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    char: CharacterProfile,
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    const el = e.currentTarget;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignorar si pointer capture no está disponible
    }
    el.style.zIndex = '30';
    dragNodeRef.current = {
      charId: char.id,
      el,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: char.position.x,
      origY: char.position.y,
      currentDx: 0,
      currentDy: 0,
      moved: false,
    };
  };

  const handleNodePointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
    charId: string,
  ) => {
    const drag = dragNodeRef.current;
    if (!drag || drag.charId !== charId) return;

    const rawDx = e.clientX - drag.startClientX;
    const rawDy = e.clientY - drag.startClientY;

    const stage = treeStageRef.current;
    let dx = rawDx;
    let dy = rawDy;
    if (stage) {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const minDx = ((68 - drag.origX) / 800) * w;
      const maxDx = ((732 - drag.origX) / 800) * w;
      const minDy = ((58 - drag.origY) / 450) * h;
      const maxDy = ((382 - drag.origY) / 450) * h;
      dx = Math.max(minDx, Math.min(maxDx, rawDx));
      dy = Math.max(minDy, Math.min(maxDy, rawDy));
    }

    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    drag.currentDx = dx;
    drag.currentDy = dy;
    drag.el.style.transform = `translate3d(calc(-50% + ${dx}px), calc(-50% + ${dy}px), 0)`;
  };

  const handleNodePointerEnd = (
    e: React.PointerEvent<HTMLDivElement>,
    charId: string,
  ) => {
    const drag = dragNodeRef.current;
    if (!drag || drag.charId !== charId) return;
    dragNodeRef.current = null;

    try {
      if (drag.el.hasPointerCapture(e.pointerId)) {
        drag.el.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignorar
    }

    drag.el.style.zIndex = '';
    drag.el.style.transform = 'translate3d(-50%, -50%, 0)';

    if (!drag.moved) {
      setSelectedCharId(charId);
      return;
    }

    const stage = treeStageRef.current;
    const rect = stage?.getBoundingClientRect();
    const w = Math.max(1, rect?.width ?? 800);
    const h = Math.max(1, rect?.height ?? 450);

    const finalX = Math.max(
      68,
      Math.min(732, Math.round(drag.origX + (drag.currentDx / w) * 800)),
    );
    const finalY = Math.max(
      58,
      Math.min(382, Math.round(drag.origY + (drag.currentDy / h) * 450)),
    );

    const nextChars = characters.map((c) =>
      c.id === drag.charId ? { ...c, position: { x: finalX, y: finalY } } : c,
    );
    setSelectedCharId(charId);
    onChangeCharactersAndRelations(nextChars, relations);
  };

  return (
    <div className="space-y-5">
      {/* Input oculto único para subir foto de rostro desde teléfono o PC */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChosen}
        className="hidden"
      />

      {/* Cabecera y botones principales */}
      <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
              <GitFork className="w-3.5 h-3.5" />
              <span>Personajes y Árbol Genealógico · 100 % interno</span>
            </span>
            <span className="rounded border border-[#3B161E] bg-[#0B090A] px-2 py-0.5 font-mono-tabular text-[11px] text-[#E3D8CA]">
              {characters.length} {characters.length === 1 ? 'personaje' : 'personajes'} ·{' '}
              {relations.length} {relations.length === 1 ? 'vínculo' : 'vínculos'}
            </span>
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
            Elenco y Lazos de «{novelTitle || 'Tu novela'}»
          </h3>
          <p className="text-xs text-[#C9BFAF] leading-relaxed">
            Tocá <strong className="text-[#D4AF37]">✨ Detectar del texto</strong> cuando quieras leer tus capítulos buscando nombres propios y parentescos. Todos tus cambios, fotos y posiciones se guardan al instante.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleManualDetect}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>✨ Detectar del texto</span>
          </button>

          <button
            type="button"
            onClick={handleArrangeTree}
            disabled={characters.length < 2}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs font-medium text-[#E3D8CA] hover:border-[#D4AF37]/50 hover:text-[#D4AF37] disabled:opacity-40"
            title="Reordenar las posiciones de los personajes en el árbol"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Ordenar árbol</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewCharForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/55 bg-[#5C1624] px-3.5 py-2.5 text-xs font-semibold text-[#FAF3E0] hover:bg-[#701B2D]"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>+ Nuevo personaje</span>
          </button>

          <button
            type="button"
            onClick={openCreateRelationModal}
            disabled={characters.length < 2}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/60 bg-[#0B090A] px-3.5 py-2.5 text-xs font-semibold text-[#D4AF37] hover:bg-[#1E0F14] disabled:opacity-40"
            title="Crear o conectar manualmente cualquier parentesco o vínculo entre personajes"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>+ Vincular personaje</span>
          </button>

          {(characters.length > 0 || relations.length > 0) && (
            <button
              type="button"
              onClick={() => setShowClearTreeConfirm(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-[#3B0C16] px-3.5 py-2.5 text-xs font-semibold text-red-200 hover:bg-red-900/70 transition-colors"
              title="Vaciar todo el árbol y empezar limpio desde cero"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-300" />
              <span>Vaciar árbol</span>
            </button>
          )}
        </div>
      </div>

      {/* Sincronización con Lector / Público */}
      <div className="rounded-xl border border-[#3B161E] bg-[#140F11] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#C9BFAF]">
          <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>
            {isPublishedNovel
              ? 'Guardado localmente y sincronizado con el «🌳 Árbol» público de tu novela (sin escaneos automáticos inesperados).'
              : 'Guardado automáticamente en tu dispositivo y se conectará al «🌳 Árbol» público al publicar.'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {ignoredNames.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onUpdateIgnoredNames([]);
                showTempMessage('Lista de nombres ignorados limpiada.');
              }}
              className="text-[11px] text-[#C9BFAF] hover:text-[#D4AF37] underline whitespace-nowrap"
              title={`Nombres excluidos de esta novela: ${ignoredNames.join(', ')}`}
            >
              Restablecer ignorados ({ignoredNames.length})
            </button>
          )}
          {isPublishedNovel && onOpenReaderTreePreview && (
            <button
              type="button"
              onClick={onOpenReaderTreePreview}
              className="text-xs font-semibold text-[#D4AF37] hover:underline whitespace-nowrap"
            >
              Ver cómo lo ven las lectoras →
            </button>
          )}
        </div>
      </div>

      {scanMessage && (
        <div className="rounded-xl border border-[#D4AF37]/50 bg-[#1B0F13] px-4 py-3 text-xs text-[#FAF3E0]">
          {scanMessage}
        </div>
      )}

      {/* Formulario rápido "+ Nuevo personaje" */}
      {showNewCharForm && (
        <form
          onSubmit={handleCreateCharacter}
          className="rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
              Agregar personaje manualmente
            </h4>
            <button
              type="button"
              onClick={() => setShowNewCharForm(false)}
              className="p-1 text-[#9C8D80] hover:text-[#F5EFE6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre (ej. Mateo)"
              required
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
            />
            <input
              type="text"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="Rol (ej. Hermano, Rival...)"
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
            />
            <select
              value={newGender}
              onChange={(e) => setNewGender(e.target.value as 'Mujer' | 'Hombre')}
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="Mujer">Mujer</option>
              <option value="Hombre">Hombre</option>
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={120}
                value={newAge}
                onChange={(e) => setNewAge(e.target.value)}
                placeholder="Edad"
                className="w-20 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] font-mono-tabular focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="submit"
                className="flex-1 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
              >
                Agregar
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Área principal: Mapa SVG interactivo + Editor de ficha */}
      {characters.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#5C1624] bg-[#140F11] p-10 text-center space-y-4">
          <GitFork className="w-10 h-10 text-[#D4AF37] mx-auto opacity-85" />
          <div className="max-w-lg mx-auto space-y-1.5">
            <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
              Tu Árbol Genealógico está listo para cobrar vida
            </h4>
            <p className="text-xs text-[#C9BFAF] leading-relaxed">
              Escribí tu capítulo usando frases naturales como «su hermano Mateo», «su padre Dante» o «prometida de Julián», y tocá{' '}
              <strong className="text-[#D4AF37]">✨ Detectar del texto</strong>{' '}
              cuando quieras armar el árbol. También podés agregar personajes manualmente desde cero.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleManualDetect}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
            >
              <Sparkles className="w-4 h-4" />
              <span>✨ Detectar del texto</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNewCharForm(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#5C1624] bg-[#0B090A] px-4 py-2.5 text-xs font-medium text-[#F5EFE6] hover:border-[#D4AF37]/50"
            >
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              <span>Crear primer personaje</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Columna izquierda: Árbol SVG con líneas doradas + conector manual */}
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="space-y-0.5">
                  <span className="block text-[11px] font-medium text-[#D4AF37]">
                    Mapa visual del Árbol · Arrastrá cada rostro para acomodarlo donde quieras
                  </span>
                  <span className="block text-[11px] text-[#C9BFAF]">
                    Tocá cualquier línea dorada para editar el vínculo · Se guarda al soltar
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {layoutSavedFeedback && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
                      ✓ Posiciones y fotos guardadas
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveLayoutExplicit}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#0B090A] px-2.5 py-1.5 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#5C1624] hover:text-[#FAF3E0] transition-colors"
                    title="Confirmar y guardar todas las posiciones (x, y) y fotos del árbol"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Guardar acomodo</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] relative overflow-x-auto">
                <div
                  ref={treeStageRef}
                  className="relative w-full min-w-[580px] h-[420px] select-none overflow-hidden"
                >
                  <svg
                    viewBox="0 0 800 450"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full"
                  >
                    <defs>
                      <linearGradient id="goldLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#B88E1E" />
                        <stop offset="50%" stopColor="#F0CE62" />
                        <stop offset="100%" stopColor="#D4AF37" />
                      </linearGradient>
                    </defs>

                    {/* Líneas doradas de conexión interactivas */}
                    {relations.map((rel, idx) => {
                      const from = characters.find((c) => c.id === rel.fromId);
                      const to = characters.find((c) => c.id === rel.toId);
                      if (!from || !to) return null;

                      const mx = (from.position.x + to.position.x) / 2;
                      const curveLift = idx % 2 === 0 ? -24 : 20;
                      const my = (from.position.y + to.position.y) / 2 + curveLift;
                      const badgeLabel = (rel.label || rel.type).slice(0, 22);
                      const badgeWidth = Math.max(80, badgeLabel.length * 6.5 + 22);
                      const pathD = `M ${from.position.x} ${from.position.y} Q ${mx} ${my} ${to.position.x} ${to.position.y}`;
                      const isEditingThis = relationModal?.relId === rel.id;

                      return (
                        <g
                          key={rel.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditRelationModal(rel);
                          }}
                          className="cursor-pointer group"
                        >
                          <path
                            d={pathD}
                            fill="none"
                            stroke="transparent"
                            strokeWidth="18"
                          />
                          <path
                            d={pathD}
                            fill="none"
                            stroke={isEditingThis ? '#FFF2B2' : 'url(#goldLineGrad)'}
                            strokeWidth={isEditingThis ? '3.4' : '2.4'}
                            strokeDasharray={rel.type === 'Rivales' ? '6 4' : undefined}
                            opacity="0.92"
                          />
                          <rect
                            x={mx - badgeWidth / 2}
                            y={my - 10}
                            width={badgeWidth}
                            height="20"
                            rx="6"
                            fill={isEditingThis ? '#5C1624' : '#140F11'}
                            stroke="#D4AF37"
                            strokeOpacity={isEditingThis ? '1' : '0.8'}
                          />
                          <text
                            x={mx}
                            y={my + 3.5}
                            textAnchor="middle"
                            fill="#F5E199"
                            fontSize="10"
                            fontWeight="600"
                          >
                            {badgeLabel} ✎
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Tarjetas HTML ligeras con arrastre por GPU (translate3d) */}
                  {characters.map((char) => {
                    const isSelected = selectedChar?.id === char.id;
                    const safeUrl = resolveSafePortraitUrl(
                      char.portraitUrl,
                      char.attributes,
                      'frontal',
                    );
                    const leftPct = (char.position.x / 800) * 100;
                    const topPct = (char.position.y / 450) * 100;

                    return (
                      <div
                        key={char.id}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedCharId(char.id);
                          }
                        }}
                        onPointerDown={(e) => handleNodePointerDown(e, char)}
                        onPointerMove={(e) => handleNodePointerMove(e, char.id)}
                        onPointerUp={(e) => handleNodePointerEnd(e, char.id)}
                        onPointerCancel={(e) => handleNodePointerEnd(e, char.id)}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          transform: 'translate3d(-50%, -50%, 0)',
                          willChange: 'transform',
                        }}
                        className="absolute w-[74px] h-[74px] cursor-grab active:cursor-grabbing touch-none select-none focus:outline-none z-10"
                      >
                        <div
                          className={`w-full h-full rounded-full overflow-hidden bg-[#0B090A] transition-shadow ${
                            isSelected
                              ? 'border-[3px] border-[#F0CE62] shadow-[0_0_22px_rgba(212,175,55,0.45)]'
                              : 'border-2 border-[#D4AF37] shadow-[0_0_16px_rgba(92,22,36,0.75)]'
                          }`}
                        >
                          <img
                            src={safeUrl}
                            alt={char.name}
                            draggable={false}
                            onError={(e) =>
                              handleImgFallback(
                                e,
                                getLocalPortraitFallback(char.attributes?.gender),
                              )
                            }
                            className="w-full h-full object-cover object-top pointer-events-none select-none"
                          />
                        </div>

                        <div
                          className={`absolute top-full mt-1 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md bg-[#0B090A]/95 text-[11px] font-semibold text-[#F5EFE6] whitespace-nowrap max-w-[132px] truncate pointer-events-none border ${
                            isSelected ? 'border-[#D4AF37]' : 'border-[#5C1624]'
                          }`}
                        >
                          {char.name}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Conector manual libre de vínculos y lista editable */}
            {characters.length >= 2 && (
              <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>+ Vincular personaje o corregir vínculo</span>
                  </span>
                  <span className="text-[11px] text-[#9C8D80]">
                    Elegí de la lista o escribí cualquier vínculo a mano
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <select
                    value={relFromId}
                    onChange={(e) => setRelFromId(e.target.value)}
                    aria-label="Primer personaje del vínculo"
                    className="sm:col-span-5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6]"
                  >
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <div className="sm:col-span-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setRelFromId(relToId);
                        setRelToId(relFromId);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-[11px] text-[#D4AF37] hover:border-[#D4AF37]"
                      title="Invertir orden de los personajes"
                      aria-label="Invertir personajes"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <select
                    value={relToId}
                    onChange={(e) => setRelToId(e.target.value)}
                    aria-label="Segundo personaje del vínculo"
                    className="sm:col-span-5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6]"
                  >
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={
                      QUICK_RELATION_PRESETS.some((p) => p.label === relLabel)
                        ? relLabel
                        : '__custom__'
                    }
                    onChange={(e) => {
                      if (e.target.value === '__custom__') return;
                      const chosen = QUICK_RELATION_PRESETS.find(
                        (p) => p.label === e.target.value,
                      );
                      setRelLabel(e.target.value);
                      if (chosen) setRelType(chosen.type);
                    }}
                    aria-label="Lista rápida de parentescos"
                    className="sm:col-span-4 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6]"
                  >
                    {QUICK_RELATION_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                    <option value="__custom__">Personalizado (escribir)...</option>
                  </select>

                  <input
                    type="text"
                    value={relLabel}
                    onChange={(e) => setRelLabel(e.target.value)}
                    placeholder="Escribí a mano (ej. Mejor amiga, Padrastro, Tutor)..."
                    aria-label="Nombre libre del parentesco o vínculo"
                    className="sm:col-span-5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6] placeholder-[#7B6E65] focus:border-[#D4AF37] focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={handleAddRelation}
                    disabled={!relFromId || !relToId || relFromId === relToId}
                    className="sm:col-span-3 rounded-lg bg-[#5C1624] border border-[#D4AF37]/50 px-3 py-2 text-xs font-semibold text-[#FAF3E0] hover:bg-[#701B2D] disabled:opacity-40"
                  >
                    Conectar
                  </button>
                </div>

                {relations.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] text-[#9C8D80]">
                      Listado de vínculos y control de secretos anti-spoiler para lectoras:
                    </p>
                    <div className="flex flex-col gap-2">
                      {relations.map((rel) => {
                        const from = characters.find((c) => c.id === rel.fromId);
                        const to = characters.find((c) => c.id === rel.toId);
                        if (!from || !to) return null;
                        const isSecret = Boolean(rel.isSecret);
                        const isUnlocked = Boolean(rel.secretUnlocked);

                        return (
                          <div
                            key={rel.id}
                            className="rounded-xl border border-[#3B161E] bg-[#0B090A] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <button
                                type="button"
                                onClick={() => openEditRelationModal(rel)}
                                className="inline-flex items-center gap-1.5 text-left truncate"
                                title="Editar este vínculo"
                              >
                                <span className="truncate">
                                  <strong className="text-[#F5EFE6]">{from.name}</strong>{' '}
                                  <span className="text-[#D4AF37]">({rel.label || rel.type})</span>{' '}
                                  <strong className="text-[#F5EFE6]">{to.name}</strong>
                                </span>
                                <Pencil className="w-3 h-3 text-[#D4AF37] shrink-0" />
                              </button>

                              {isSecret && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                                    isUnlocked
                                      ? 'border border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                                      : 'border border-amber-500/40 bg-amber-950/40 text-amber-300'
                                  }`}
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>{isUnlocked ? '🔓 Revelado' : '🔒 Secreto oculto'}</span>
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isSecret && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextRels = relations.map((r) =>
                                      r.id === rel.id
                                        ? { ...r, secretUnlocked: !r.secretUnlocked }
                                        : r,
                                    );
                                    onChangeCharactersAndRelations(characters, nextRels);
                                    showTempMessage(
                                      !isUnlocked
                                        ? `Vínculo entre ${from.name} y ${to.name} revelado para las lectoras ✓`
                                        : `Vínculo entre ${from.name} y ${to.name} vuelto a ocultar con candado.`,
                                    );
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                    isUnlocked
                                      ? 'border border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:text-[#F5EFE6]'
                                      : 'border border-[#D4AF37]/60 bg-[#5C1624] text-[#FAF3E0] hover:bg-[#701B2D]'
                                  }`}
                                >
                                  {isUnlocked ? <span>Volver a ocultar</span> : <span>🔓 Revelar ahora</span>}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleRemoveRelation(rel.id)}
                                className="p-1 text-[#9C8D80] hover:text-red-300"
                                aria-label={`Quitar vínculo entre ${from.name} y ${to.name}`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Columna derecha: Inspector del personaje seleccionado (foto + datos + candados spoiler) */}
          <div className="xl:col-span-5">
            {selectedChar && (
              <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-5 space-y-5">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                  {/* Marco circular grande para el rostro */}
                  <div className="flex flex-col items-center gap-2 shrink-0">
                    <div className="w-24 h-24 rounded-full border-2 border-[#D4AF37] overflow-hidden bg-[#0B090A] shadow-[0_0_20px_rgba(212,175,55,0.2)]">
                      <img
                        src={resolveSafePortraitUrl(
                          selectedChar.portraitUrl,
                          selectedChar.attributes,
                          'frontal',
                        )}
                        alt={selectedChar.name}
                        onError={(e) =>
                          handleImgFallback(
                            e,
                            getLocalPortraitFallback(selectedChar.attributes?.gender),
                          )
                        }
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTriggerPhotoUpload(selectedChar.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#0B090A] hover:bg-[#E0BE4C] whitespace-nowrap"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Subir foto / cara</span>
                    </button>
                  </div>

                  <div className="flex-1 w-full space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <label className="block text-[10px] uppercase tracking-wider text-[#D4AF37] mb-1">
                          Nombre del personaje
                        </label>
                        <input
                          type="text"
                          value={selectedChar.name}
                          onChange={(e) =>
                            handleUpdateSelectedCharField({ name: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-1.5 font-display text-xl font-semibold text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteChar(selectedChar)}
                        className="mt-5 p-2 rounded-lg border border-[#6E1B2B] bg-[#2D0D14] text-red-200 hover:bg-[#5C1624]"
                        title="Quitar personaje del árbol"
                        aria-label={`Eliminar a ${selectedChar.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-[#C9BFAF] mb-1">
                          Rol / Parentesco
                        </label>
                        <input
                          type="text"
                          value={selectedChar.role}
                          onChange={(e) =>
                            handleUpdateSelectedCharField({ role: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#C9BFAF] mb-1">
                          Edad
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={selectedChar.age}
                          onChange={(e) =>
                            handleUpdateSelectedCharField({
                              age: Math.max(1, Number(e.target.value) || 20),
                            })
                          }
                          className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs text-[#F5EFE6] font-mono-tabular focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#D4AF37] mb-1">
                    Notas, personalidad o primera aparición
                  </label>
                  <textarea
                    rows={2}
                    value={selectedChar.personality}
                    onChange={(e) =>
                      handleUpdateSelectedCharField({ personality: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] p-2.5 text-xs leading-relaxed text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none resize-y"
                  />
                </div>

                {/* Bloqueo secreto del personaje */}
                <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-2">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="space-y-0.5">
                      <span className="text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        <span>🔒 Personaje y Relaciones Secretas (Anti-spoiler)</span>
                      </span>
                      <p className="text-[11px] text-[#C9BFAF] leading-relaxed">
                        Ocultar este personaje en el árbol público hasta que lo desbloquees.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedChar.isSecret)}
                      onChange={(e) => {
                        const nextChars = characters.map((c) =>
                          c.id === selectedChar.id
                            ? {
                                ...c,
                                isSecret: e.target.checked,
                                secretUnlocked: e.target.checked ? c.secretUnlocked : undefined,
                              }
                            : c,
                        );
                        onChangeCharactersAndRelations(nextChars, relations);
                      }}
                      className="w-4 h-4 rounded border-[#3B161E] bg-[#140F11] text-[#D4AF37] focus:ring-[#D4AF37]"
                    />
                  </label>
                  {selectedChar.isSecret && (
                    <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs">
                      <span className="text-[#9C8D80]">
                        {selectedChar.secretUnlocked ? '🔓 Revelado para lectoras' : '🔒 Oculto en árbol público'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextChars = characters.map((c) =>
                            c.id === selectedChar.id
                              ? { ...c, secretUnlocked: !c.secretUnlocked }
                              : c,
                          );
                          onChangeCharactersAndRelations(nextChars, relations);
                        }}
                        className="rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3 py-1 text-[11px] font-semibold text-[#FAF3E0] hover:bg-[#701B2D]"
                      >
                        {selectedChar.secretUnlocked ? 'Volver a ocultar' : '🔓 Revelar ahora'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Candados anti-spoiler por capítulo */}
                <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Secretos y Candados anti-spoiler</span>
                    </span>
                    <span className="text-[10px] text-[#9C8D80]">
                      Se destraban en el capítulo indicado
                    </span>
                  </div>

                  {(selectedChar.secrets ?? []).length > 0 && (
                    <div className="space-y-2">
                      {(selectedChar.secrets ?? []).map((sec) => (
                        <div
                          key={sec.id}
                          className="rounded-lg border border-[#5C1624] bg-[#140F11] px-3 py-2 flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#D4AF37] inline-flex items-center gap-1">
                              <Unlock className="w-3 h-3" />
                              <span>
                                Cap. {sec.unlockChapter}: {sec.title}
                              </span>
                            </p>
                            <p className="text-[#C9BFAF] text-[11px] mt-0.5 leading-relaxed">
                              {sec.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveSecret(sec.id)}
                            className="p-1 text-[#9C8D80] hover:text-red-300 shrink-0"
                            aria-label="Quitar secreto"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAddSecret} className="space-y-2 pt-1">
                    <div className="grid grid-cols-3 gap-2">
                      <label className="col-span-1 flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-2 py-1.5 text-[11px] text-[#C9BFAF]">
                        <span>Cap.</span>
                        <input
                          type="number"
                          min={1}
                          value={secretChapter}
                          onChange={(e) =>
                            setSecretChapter(Math.max(1, Number(e.target.value) || 1))
                          }
                          className="w-full bg-transparent text-[#D4AF37] font-mono-tabular font-semibold focus:outline-none"
                        />
                      </label>
                      <input
                        type="text"
                        value={secretTitle}
                        onChange={(e) => setSecretTitle(e.target.value)}
                        placeholder="Título del secreto (ej. Su verdadero padre)"
                        className="col-span-2 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-1.5 text-[11px] text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={secretDesc}
                        onChange={(e) => setSecretDesc(e.target.value)}
                        placeholder="Detalle oculto hasta ese capítulo..."
                        className="flex-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-1.5 text-[11px] text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!secretTitle.trim()}
                        className="rounded-lg bg-[#5C1624] border border-[#D4AF37]/50 px-3 py-1.5 text-[11px] font-semibold text-[#FAF3E0] hover:bg-[#701B2D] disabled:opacity-40 whitespace-nowrap"
                      >
                        + Candado
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tarjetas rápidas de todos los personajes con botón directo "📷 Subir foto / cara" */}
      {characters.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
              Tarjetas del Elenco ({characters.length})
            </h4>
            <span className="text-xs text-[#9C8D80]">
              Subí una foto real o de referencia en cualquier tarjeta con un clic
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {characters.map((char) => {
              const isSelected = selectedChar?.id === char.id;
              const charLinks = getCharRelationsSummary(char.id);
              const safeUrl = resolveSafePortraitUrl(
                char.portraitUrl,
                char.attributes,
                'frontal',
              );

              return (
                <div
                  key={char.id}
                  onClick={() => setSelectedCharId(char.id)}
                  className={`rounded-2xl border p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-[#D4AF37] bg-[#1A0F13]'
                      : 'border-[#3B161E] bg-[#140F11] hover:border-[#D4AF37]/45'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-20 h-20 rounded-full border-2 border-[#D4AF37] overflow-hidden bg-[#0B090A] shrink-0">
                      <img
                        src={safeUrl}
                        alt={char.name}
                        onError={(e) =>
                          handleImgFallback(
                            e,
                            getLocalPortraitFallback(char.attributes?.gender),
                          )
                        }
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-display text-xl font-semibold text-[#F5EFE6] truncate">
                          {char.name}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => handleToggleCharacterSecret(char.id, e)}
                          className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                            char.isSecret
                              ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                              : 'border-[#3B161E] bg-[#0B090A] text-[#9C8D80] hover:text-[#D4AF37]'
                          }`}
                          title={char.isSecret ? 'Personaje secreto (clic para hacer público)' : 'Marcar personaje como secreto / anti-spoiler'}
                          aria-label={`Alternar secreto para ${char.name}`}
                        >
                          {char.isSecret ? <Lock className="w-3.5 h-3.5 text-[#D4AF37]" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <p className="text-xs text-[#D4AF37] truncate">
                        {char.role} · {char.age} años
                      </p>
                      {charLinks.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {charLinks.slice(0, 2).map((lk, i) => (
                            <span
                              key={i}
                              className="rounded border border-[#D4AF37]/30 bg-[#0B090A] px-1.5 py-0.5 text-[10px] text-[#E3D8CA] truncate max-w-[165px]"
                            >
                              {lk}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 pt-2 border-t border-white/5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleTriggerPhotoUpload(char.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#5C1624] px-3 py-2 text-xs font-semibold text-[#FAF3E0] hover:bg-[#701B2D] transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>📷 Subir foto / cara</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteChar(char)}
                      className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-red-400/50 hover:text-red-300"
                      title={`Eliminar a ${char.name}`}
                      aria-label={`Eliminar a ${char.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal de recorte circular centrado en el rostro */}
      {cropTarget && (
        <FaceCropModal
          characterName={cropTarget.characterName}
          imageFile={cropTarget.file}
          onClose={() => setCropTarget(null)}
          onConfirmCrop={(croppedDataUrl) => {
            const targetId = cropTarget.characterId;
            const targetName = cropTarget.characterName;
            setCropTarget(null);
            const nextChars = characters.map((c) =>
              c.id === targetId
                ? {
                    ...c,
                    portraitUrl: croppedDataUrl,
                    profilePortraitUrl: croppedDataUrl,
                  }
                : c,
            );
            onChangeCharactersAndRelations(nextChars, relations);
            setSelectedCharId(targetId);
            showTempMessage(
              `Foto de rostro guardada y optimizada para «${targetName}» en el árbol ✓`,
            );
          }}
        />
      )}

      {/* Modal de creación y edición total de relaciones / parentescos */}
      {relationModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[88] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        >
          <form
            onSubmit={handleSaveRelationModal}
            className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                  {relationModal.mode === 'edit'
                    ? 'Corregir o editar vínculo del árbol'
                    : 'Vincular personajes manualmente'}
                </p>
                <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                  {relationModal.mode === 'edit'
                    ? 'Ajustar parentesco o relación'
                    : 'Nuevo vínculo en el árbol'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setRelationModal(null)}
                className="p-1.5 text-[#C9BFAF] hover:text-[#F5EFE6]"
                aria-label="Cerrar editor de vínculo"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[10px] uppercase tracking-wider text-[#C9BFAF] mb-1">
                  Personaje A
                </label>
                <select
                  value={relationModal.fromId}
                  onChange={(e) =>
                    setRelationModal((prev) =>
                      prev ? { ...prev, fromId: e.target.value } : prev,
                    )
                  }
                  className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                >
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-1 flex justify-center pb-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setRelationModal((prev) =>
                      prev ? { ...prev, fromId: prev.toId, toId: prev.fromId } : prev,
                    )
                  }
                  className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#D4AF37] hover:border-[#D4AF37]"
                  title="Invertir dirección del vínculo"
                  aria-label="Invertir dirección"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[10px] uppercase tracking-wider text-[#C9BFAF] mb-1">
                  Personaje B
                </label>
                <select
                  value={relationModal.toId}
                  onChange={(e) =>
                    setRelationModal((prev) =>
                      prev ? { ...prev, toId: e.target.value } : prev,
                    )
                  }
                  className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                >
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {relationModal.fromId === relationModal.toId && (
              <p className="text-[11px] text-amber-300">
                Elegí dos personajes distintos para conectar el vínculo.
              </p>
            )}

            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-[#D4AF37]">
                Escribí libremente el parentesco o vínculo (o elegí uno abajo):
              </label>
              <input
                type="text"
                value={relationModal.label}
                onChange={(e) =>
                  setRelationModal((prev) =>
                    prev ? { ...prev, label: e.target.value } : prev,
                  )
                }
                placeholder="Ej. Mejor amiga, Padrastro, Madrastra, Amante secreto, Tutor, Guardia..."
                required
                className="w-full rounded-lg border border-[#D4AF37]/50 bg-[#0B090A] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder-[#7B6E65] focus:border-[#D4AF37] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
                {QUICK_RELATION_PRESETS.map((preset) => {
                  const active =
                    relationModal.label.trim().toLowerCase() === preset.label.toLowerCase();
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setRelationModal((prev) =>
                          prev ? { ...prev, label: preset.label, type: preset.type } : prev,
                        )
                      }
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                          : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/45'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#C9BFAF] mb-1.5">
                Grupo en el árbol genealógico (estilo de línea y jerarquía)
              </label>
              <select
                value={relationModal.type}
                onChange={(e) =>
                  setRelationModal((prev) =>
                    prev ? { ...prev, type: e.target.value as RelationType } : prev,
                  )
                }
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
              >
                {RELATION_CATEGORIES.map((cat) => (
                  <option key={cat.type} value={cat.type}>
                    {cat.type} — {cat.hint}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>🔒 Vínculo / Identidad Secreta</span>
                  </span>
                  <p className="text-[11px] text-[#C9BFAF] leading-relaxed">
                    Oculto para lectoras en el árbol público hasta que lo desbloquees en tu panel.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={relationModal.isSecret}
                  onChange={(e) =>
                    setRelationModal((prev) =>
                      prev ? { ...prev, isSecret: e.target.checked } : prev,
                    )
                  }
                  className="w-4 h-4 rounded border-[#3B161E] bg-[#140F11] text-[#D4AF37] focus:ring-[#D4AF37]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              {relationModal.mode === 'edit' && relationModal.relId ? (
                <button
                  type="button"
                  onClick={() => handleRemoveRelation(relationModal.relId!)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-[#2D0D14] px-3 py-2 text-xs font-medium text-red-200 hover:bg-[#5C1624]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Borrar línea</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRelationModal(null)}
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-4 py-2 text-xs font-medium text-[#C9BFAF]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    !relationModal.fromId ||
                    !relationModal.toId ||
                    relationModal.fromId === relationModal.toId ||
                    !relationModal.label.trim()
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-45"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {relationModal.mode === 'edit' ? 'Guardar cambios' : 'Crear vínculo'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Confirmación discreta para eliminar personaje */}
      {pendingDeleteChar && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#5C1624] bg-[#140F11] p-6 shadow-2xl space-y-4">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                Quitar del árbol
              </p>
              <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                ¿Eliminar a {pendingDeleteChar.name}?
              </h4>
              <p className="text-xs text-[#C9BFAF] leading-relaxed">
                Se borrará su ficha y sus conexiones del árbol, y quedará guardado como nombre ignorado en esta novela para que «✨ Detectar del texto» no vuelva a recrearlo.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteChar(null)}
                className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-4 py-2 text-xs font-medium text-[#C9BFAF]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCharacter}
                className="rounded-lg border border-red-500/40 bg-[#701B2D] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#8E2438]"
              >
                Sí, quitar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmación para vaciar todo el árbol */}
      {showClearTreeConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[86] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-red-500/45 bg-[#140F11] p-6 shadow-2xl space-y-4">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-widest text-red-300 font-semibold">
                Vaciar árbol genealógico
              </p>
              <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                ¿Empezar limpio desde cero?
              </h4>
              <p className="text-xs text-[#C9BFAF] leading-relaxed">
                Se eliminarán los {characters.length} personaje(s) y {relations.length} vínculo(s) actuales del árbol de esta novela. Tus capítulos escritos no se tocarán.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClearTreeConfirm(false)}
                className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-4 py-2 text-xs font-medium text-[#C9BFAF]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmClearTree}
                className="rounded-lg border border-red-500/50 bg-[#8E1C2E] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-red-800"
              >
                Sí, vaciar árbol
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

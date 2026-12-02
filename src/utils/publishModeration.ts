export interface ManuscriptModerationResult {
  allowed: boolean;
  suspended: boolean;
  violatedLaw: string;
  reason: string;
}

function normalizeManuscriptText(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

const ZERO_TOLERANCE_MANUSCRIPT_RULES: Array<{ regex: RegExp; law: string }> = [
  {
    regex: /\b(zoofilia|bestialidad|sexo\s+con\s+animales|zoofil[oa]s?)\b/i,
    law: 'Prohibición absoluta de zoofilia',
  },
  {
    regex:
      /\b(pedofilia|pedofil[oa]s?|pornografia\s+infantil|abuso\s+sexual\s+infantil|explotacion\s+sexual\s+infantil|sexo\s+con\s+(menores|ninos|ninas)|csam)\b/i,
    law: 'Protección absoluta contra el abuso y explotación infantil',
  },
  {
    regex:
      /\b(incesto|relacion\s+incestuosa|sexo\s+con\s+mi\s+(hija|hijo|hermana|hermano|madre|padre))\b/i,
    law: 'Prohibición absoluta de incesto',
  },
];

const COPYRIGHT_PIRACY_SIGNATURES: RegExp[] = [
  /\b(z-?library|libgen|lectulandia|epublibre|bajar\s+libro\s+gratis|descarga\s+pirata|pdf\s+pirateado)\b/i,
  /\b(todos\s+los\s+derechos\s+pertenecen\s+a\s+penguin|planeta\s+de\s+libros\s+©|resubido\s+sin\s+autorizacion)\b/i,
];

export function moderateManuscriptLocally(params: {
  title: string;
  text: string;
  declaredOriginality?: boolean;
}): ManuscriptModerationResult {
  if (params.declaredOriginality === false) {
    return {
      allowed: false,
      suspended: false,
      violatedLaw: 'Derechos de autor y autoría original',
      reason:
        'Debés confirmar que el texto es de tu autoría original y no infringe derechos de autor.',
    };
  }

  const title = (params.title || '').trim();
  const body = (params.text || '').trim();

  if (!body) {
    return {
      allowed: false,
      suspended: false,
      violatedLaw: 'Contenido vacío',
      reason: 'Escribí al menos unas líneas en el capítulo antes de publicar o programar.',
    };
  }

  const combinedRaw = `${title}\n\n${body}`;
  const combinedNorm = normalizeManuscriptText(combinedRaw);

  for (const rule of ZERO_TOLERANCE_MANUSCRIPT_RULES) {
    if (rule.regex.test(combinedRaw) || rule.regex.test(combinedNorm)) {
      return {
        allowed: false,
        suspended: true,
        violatedLaw: rule.law,
        reason:
          'Publicación bloqueada al instante por infringir las Leyes de Tolerancia Cero de Noctabooks.',
      };
    }
  }

  for (const piracyRegex of COPYRIGHT_PIRACY_SIGNATURES) {
    if (piracyRegex.test(combinedRaw) || piracyRegex.test(combinedNorm)) {
      return {
        allowed: false,
        suspended: false,
        violatedLaw: 'Protección de Derechos de Autor (Anti-Plagio)',
        reason:
          'Detectamos indicios de distribución no autorizada o copia de terceros. Solo podés publicar obras 100 % originales o autorizadas.',
      };
    }
  }

  return {
    allowed: true,
    suspended: false,
    violatedLaw: 'Ninguna',
    reason: 'Verificado conforme a las Leyes de Noctabooks y derechos de autor.',
  };
}

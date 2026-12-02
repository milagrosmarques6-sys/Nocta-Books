export type SpellSuggestionCategory = 'tilde' | 'puntuacion' | 'ortografia';

export interface SpellSuggestion {
  id: string;
  category: SpellSuggestionCategory;
  categoryLabel: string;
  start: number;
  end: number;
  original: string;
  replacement: string;
  reason: string;
  contextBefore: string;
  contextAfter: string;
  paragraphIndex: number;
}

export interface AnalyzeSpanishOptions {
  protectedTerms?: string[];
}

/**
 * Palabras reales, modismos argentinos/latinos, préstamos literarios o formas válidas
 * que JAMÁS deben ser reemplazadas ni alteradas.
 */
const SAFE_WORD_ALLOWLIST = new Set<string>([
  'paca',
  'pacas',
  'vos',
  'che',
  'boludo',
  'boluda',
  'boludos',
  'boludas',
  'pibe',
  'piba',
  'pibes',
  'pibas',
  'mina',
  'minas',
  'laburo',
  'laburar',
  'guita',
  'bondi',
  'mate',
  'chabon',
  'chabón',
  'posta',
  'bancar',
  'banco',
  'morfar',
  'morfi',
  'flaco',
  'flaca',
  'chamuyo',
  'chamuyar',
  'quilombo',
  'fiaca',
  'birra',
  'chamba',
  'chambear',
  'wey',
  'guey',
  'güey',
  'chevere',
  'chévere',
  'bacan',
  'bacán',
  'parce',
  'parcero',
  'parcera',
  'chamo',
  'chama',
  'pololo',
  'polola',
  'cachar',
  'fome',
  'majo',
  'maja',
  'curro',
  'chulo',
  'chula',
  'ahorita',
  'orita',
  'mande',
  'orale',
  'órale',
  'chido',
  'chida',
  'padrisimo',
  'padrísimo',
  'morro',
  'morra',
  'carnal',
  'pana',
  'jerga',
  'bardo',
  'piola',
  'copado',
  'copada',
  're',
  'flashar',
  'flashear',
  'bajon',
  'bajón',
  'groso',
  'grosa',
  'zafar',
  'garpa',
  'bondiola',
  'fernet',
  'asado',
  'sabia',
  'seria',
  'numero',
  'genero',
  'titulo',
  'circulo',
  'rio',
  'miro',
  'susurro',
  'suspiro',
  'grito',
  'termino',
  'animo',
  'limite',
  'deposito',
  'ejercito',
  'habito',
  'esta',
  'estas',
  'papa',
  'mama',
  'bebe',
  'cortes',
  'sabana',
  'solo',
  'guion',
  'truhan',
  'fue',
  'fui',
  'dio',
  'vio',
  'este',
  'ese',
  'aquel',
  'tubo',
  'tuvo',
  'valla',
  'vaya',
  'callo',
  'cayo',
  'rallo',
  'rayo',
  'halla',
  'haya',
  'asta',
  'hasta',
  'ola',
  'hola',
  'echa',
  'echo',
  'hecha',
  'hecho',
  'ora',
  'hora',
  'ay',
  'hay',
  'grava',
  'graba',
  'gravar',
  'grabar',
  'basto',
  'vasto',
  'vasta',
  'basta',
  'bello',
  'vello',
  'bota',
  'vota',
  'botar',
  'votar',
  'bienes',
  'vienes',
  'cabe',
  'cave',
  'hierba',
  'yerba',
  'rebelar',
  'revelar',
  'ribera',
  'rivera',
  'baca',
  'vaca',
  'varon',
  'varón',
  'baron',
  'barón',
  'ves',
  'vez',
  'has',
  'haz',
  'casa',
  'caza',
  'casar',
  'cazar',
  'cocer',
  'coser',
  'ciervo',
  'siervo',
  'cima',
  'sima',
  'cede',
  'sede',
  'cegar',
  'segar',
  'ciento',
  'siento',
  'cita',
  'sita',
  'consejo',
  'concejo',
  'rosa',
  'roza',
  'risa',
  'riza',
  'tasa',
  'taza',
  'abrazar',
  'abrasar',
  'azar',
  'asar',
  'huso',
  'uso',
  'ojear',
  'hojear',
  'honda',
  'onda',
  'arte',
  'harte',
  'errar',
  'herrar',
  'azahar',
  'pizza',
  'jazz',
  'mozzarella',
  'espresso',
  'cappuccino',
  'paparazzi',
  'graffiti',
  'confetti',
  'staff',
  'app',
  'apps',
  'wattpad',
  'whatsapp',
  'tiktok',
  'booktok',
  'boss',
  'miss',
  'kiss',
  'spoiler',
  'spoilers',
  'cliffhanger',
  'darkromance',
  'shipping',
  'fanfic',
  'hobby',
  'lobby',
  'gourmet',
  'ballet',
  'ok',
  'okay',
  'bye',
  'please',
  'sorry',
  'love',
  'baby',
  'darling',
  'queen',
  'king',
  'coffee',
]);

/**
 * Nombres propios comunes que si aparecen con mayúscula inicial (ej. al inicio de oración)
 * no deben forzarse a llevar tilde por si corresponden al nombre sin tilde de un personaje.
 */
const CAPITALIZED_NAME_GUARD = new Set<string>([
  'angel',
  'leon',
  'rocio',
  'sofia',
  'lucia',
  'maria',
  'tomas',
  'martin',
  'andres',
  'adrian',
  'julian',
  'nicolas',
  'sebastian',
  'matias',
  'raul',
  'oscar',
  'hector',
  'victor',
  'cesar',
  'ruben',
  'ivan',
  'simon',
  'elias',
  'ines',
  'belen',
  'monica',
  'veronica',
  'alvaro',
  'ramon',
  'joaquin',
  'agustin',
  'german',
  'jesus',
  'jose',
  'dario',
  'fabian',
  'esteban',
]);

/**
 * Palabras en español que INEQUÍVOCAMENTE llevan tilde (sin homógrafo válido sin tilde).
 */
const UNAMBIGUOUS_ACCENTS: Record<string, string> = {
  // Adverbios, nexos y frecuentes
  aca: 'acá',
  ademas: 'además',
  adios: 'adiós',
  ahi: 'ahí',
  algun: 'algún',
  alla: 'allá',
  alli: 'allí',
  aqui: 'aquí',
  asi: 'así',
  atras: 'atrás',
  compas: 'compás',
  demas: 'demás',
  despues: 'después',
  detras: 'detrás',
  jamas: 'jamás',
  ningun: 'ningún',
  ojala: 'ojalá',
  quiza: 'quizá',
  quizas: 'quizás',
  recien: 'recién',
  reves: 'revés',
  segun: 'según',
  tambien: 'también',
  todavia: 'todavía',
  traves: 'través',

  // Sustantivos agudos en -ión / -ón / -ín / -án / -és / -ú / -í
  accion: 'acción',
  atencion: 'atención',
  cancion: 'canción',
  coleccion: 'colección',
  compasion: 'compasión',
  comprension: 'comprensión',
  comunicacion: 'comunicación',
  confesion: 'confesión',
  confusion: 'confusión',
  conspiracion: 'conspiración',
  conversacion: 'conversación',
  corazon: 'corazón',
  creacion: 'creación',
  decision: 'decisión',
  declaracion: 'declaración',
  desesperacion: 'desesperación',
  destruccion: 'destrucción',
  devocion: 'devoción',
  direccion: 'dirección',
  discusion: 'discusión',
  distraccion: 'distracción',
  edicion: 'edición',
  educacion: 'educación',
  eleccion: 'elección',
  emocion: 'emoción',
  estacion: 'estación',
  excepcion: 'excepción',
  explicacion: 'explicación',
  explosion: 'explosión',
  expresion: 'expresión',
  extincion: 'extinción',
  fascinacion: 'fascinación',
  frustracion: 'frustración',
  habitacion: 'habitación',
  ilusion: 'ilusión',
  imaginacion: 'imaginación',
  impresion: 'impresión',
  informacion: 'información',
  inscripcion: 'inscripción',
  intencion: 'intención',
  interrupcion: 'interrupción',
  invitacion: 'invitación',
  leccion: 'lección',
  maldicion: 'maldición',
  mansion: 'mansión',
  mision: 'misión',
  nacion: 'nación',
  narracion: 'narración',
  obsesion: 'obsesión',
  ocasion: 'ocasión',
  operacion: 'operación',
  opinion: 'opinión',
  oracion: 'oración',
  pasion: 'pasión',
  perfeccion: 'perfección',
  persecucion: 'persecución',
  posesion: 'posesión',
  precaucion: 'precaución',
  preocupacion: 'preocupación',
  presion: 'presión',
  prision: 'prisión',
  produccion: 'producción',
  profesion: 'profesión',
  promocion: 'promoción',
  proteccion: 'protección',
  puntuacion: 'puntuación',
  razon: 'razón',
  reaccion: 'reacción',
  rebelion: 'rebelión',
  redencion: 'redención',
  reflexion: 'reflexión',
  relacion: 'relación',
  religion: 'religión',
  rendicion: 'rendición',
  reputacion: 'reputación',
  respiracion: 'respiración',
  reunion: 'reunión',
  revelacion: 'revelación',
  revolucion: 'revolución',
  salvacion: 'salvación',
  satisfaccion: 'satisfacción',
  seduccion: 'seducción',
  sensacion: 'sensación',
  separacion: 'separación',
  situacion: 'situación',
  solucion: 'solución',
  tentacion: 'tentación',
  tension: 'tensión',
  traicion: 'traición',
  transformacion: 'transformación',
  transicion: 'transición',
  union: 'unión',
  version: 'versión',
  vision: 'visión',
  vocacion: 'vocación',
  bendicion: 'bendición',

  // Otros agudos inequívocos
  alacran: 'alacrán',
  aleman: 'alemán',
  avion: 'avión',
  balcon: 'balcón',
  bambu: 'bambú',
  botin: 'botín',
  boton: 'botón',
  cafe: 'café',
  cajon: 'cajón',
  camion: 'camión',
  capitan: 'capitán',
  carmesi: 'carmesí',
  cipres: 'ciprés',
  colchon: 'colchón',
  comun: 'común',
  cinturon: 'cinturón',
  dragon: 'dragón',
  escalon: 'escalón',
  frances: 'francés',
  frenesi: 'frenesí',
  guardian: 'guardián',
  halcon: 'halcón',
  huracan: 'huracán',
  ingles: 'inglés',
  interes: 'interés',
  jardin: 'jardín',
  leon: 'león',
  martin: 'martín',
  menu: 'menú',
  monton: 'montón',
  pantalon: 'pantalón',
  porton: 'portón',
  portugues: 'portugués',
  rincon: 'rincón',
  rubi: 'rubí',
  salon: 'salón',
  sillon: 'sillón',
  sofa: 'sofá',
  tabu: 'tabú',
  volcan: 'volcán',

  // Graves con tilde inequívocos
  agil: 'ágil',
  album: 'álbum',
  angel: 'ángel',
  arbol: 'árbol',
  azucar: 'azúcar',
  cadaver: 'cadáver',
  caliz: 'cáliz',
  caracter: 'carácter',
  carcel: 'cárcel',
  cesped: 'césped',
  climax: 'clímax',
  crater: 'cráter',
  debil: 'débil',
  dificil: 'difícil',
  docil: 'dócil',
  dolar: 'dólar',
  esteril: 'estéril',
  facil: 'fácil',
  fenix: 'fénix',
  fragil: 'frágil',
  habil: 'hábil',
  huesped: 'huésped',
  inutil: 'inútil',
  lapiz: 'lápiz',
  lider: 'líder',
  marmol: 'mármol',
  martir: 'mártir',
  movil: 'móvil',
  poster: 'póster',
  simil: 'símil',
  torax: 'tórax',
  trebol: 'trébol',
  tunel: 'túnel',
  util: 'útil',

  // Hiatos acentuales inequívocos (-ía, -ío, -úo, etc.)
  agonia: 'agonía',
  albedrio: 'albedrío',
  alegria: 'alegría',
  anatomia: 'anatomía',
  anarquia: 'anarquía',
  armonia: 'armonía',
  biologia: 'biología',
  brujeria: 'brujería',
  caia: 'caía',
  caida: 'caída',
  caidas: 'caídas',
  caido: 'caído',
  caidos: 'caídos',
  categoria: 'categoría',
  categorias: 'categorías',
  cercania: 'cercanía',
  cobardia: 'cobardía',
  compañia: 'compañía',
  cortesia: 'cortesía',
  creia: 'creía',
  creian: 'creían',
  creias: 'creías',
  deberia: 'debería',
  deberian: 'deberían',
  deberias: 'deberías',
  decia: 'decía',
  decian: 'decían',
  decias: 'decías',
  desafio: 'desafío',
  desafios: 'desafíos',
  desvario: 'desvarío',
  dia: 'día',
  dias: 'días',
  dinastia: 'dinastía',
  diria: 'diría',
  dirian: 'dirían',
  distopia: 'distopía',
  dormia: 'dormía',
  dormian: 'dormían',
  economia: 'economía',
  energia: 'energía',
  energias: 'energías',
  enfermeria: 'enfermería',
  escalofrio: 'escalofrío',
  escalofrios: 'escalofríos',
  estanteria: 'estantería',
  estaria: 'estaría',
  estarian: 'estarían',
  estarias: 'estarías',
  fantasia: 'fantasía',
  fantasias: 'fantasías',
  filosofia: 'filosofía',
  fria: 'fría',
  frias: 'frías',
  frio: 'frío',
  frios: 'fríos',
  galeria: 'galería',
  garantia: 'garantía',
  guia: 'guía',
  guias: 'guías',
  habia: 'había',
  habian: 'habían',
  habias: 'habías',
  habiamos: 'habíamos',
  habria: 'habría',
  habrian: 'habrían',
  habrias: 'habrías',
  haria: 'haría',
  harian: 'harían',
  harias: 'harías',
  hechiceria: 'hechicería',
  heroina: 'heroína',
  hipocresia: 'hipocresía',
  ironia: 'ironía',
  joyeria: 'joyería',
  judio: 'judío',
  latia: 'latía',
  latian: 'latían',
  leia: 'leía',
  leian: 'leían',
  lejania: 'lejanía',
  libreria: 'librería',
  mayoria: 'mayoría',
  melancolia: 'melancolía',
  melodia: 'melodía',
  mia: 'mía',
  mias: 'mías',
  minoria: 'minoría',
  mio: 'mío',
  mios: 'míos',
  monarquia: 'monarquía',
  morian: 'morían',
  moriria: 'moriría',
  navio: 'navío',
  oia: 'oía',
  oian: 'oían',
  oido: 'oído',
  oidos: 'oídos',
  ortografia: 'ortografía',
  osadia: 'osadía',
  panaderia: 'panadería',
  paraiso: 'paraíso',
  parecia: 'parecía',
  parecian: 'parecían',
  podia: 'podía',
  podian: 'podían',
  podias: 'podías',
  podria: 'podría',
  podrian: 'podrían',
  podrias: 'podrías',
  poesia: 'poesía',
  profecia: 'profecía',
  psicologia: 'psicología',
  queria: 'quería',
  querian: 'querían',
  querias: 'querías',
  querria: 'querría',
  rebeldia: 'rebeldía',
  reia: 'reía',
  reian: 'reían',
  reir: 'reír',
  rocio: 'rocío',
  sabian: 'sabían',
  sabria: 'sabría',
  sabrian: 'sabrían',
  sentia: 'sentía',
  sentian: 'sentían',
  sentias: 'sentías',
  sentiria: 'sentiría',
  simetria: 'simetría',
  sinfonia: 'sinfonía',
  sombria: 'sombría',
  sombrias: 'sombrías',
  sombrio: 'sombrío',
  sombrios: 'sombríos',
  sonrei: 'sonreí',
  sonreia: 'sonreía',
  sonreian: 'sonreían',
  sonreir: 'sonreír',
  sufria: 'sufría',
  sufrian: 'sufrían',
  tardio: 'tardío',
  tecnologia: 'tecnología',
  temia: 'temía',
  temian: 'temían',
  tendria: 'tendría',
  tendrian: 'tendrían',
  tenia: 'tenía',
  tenian: 'tenían',
  tenias: 'tenías',
  teniamos: 'teníamos',
  teoria: 'teoría',
  tia: 'tía',
  tias: 'tías',
  tio: 'tío',
  tios: 'tíos',
  tirania: 'tiranía',
  tonteria: 'tontería',
  traia: 'traía',
  traian: 'traían',
  utopia: 'utopía',
  vacia: 'vacía',
  vacias: 'vacías',
  vacio: 'vacío',
  vacios: 'vacíos',
  valentia: 'valentía',
  veia: 'veía',
  veian: 'veían',
  vendria: 'vendría',
  venia: 'venía',
  venian: 'venían',
  vivian: 'vivían',
  viviria: 'viviría',
  volvia: 'volvía',
  volvian: 'volvían',
  volveria: 'volvería',
  buhos: 'búhos',
  buho: 'búho',

  // Esdrújulas y sobresdrújulas inequívocas
  acida: 'ácida',
  acido: 'ácido',
  analisis: 'análisis',
  angulos: 'ángulos',
  angulo: 'ángulo',
  antonimo: 'antónimo',
  area: 'área',
  areas: 'áreas',
  articulo: 'artículo',
  articulos: 'artículos',
  atmosfera: 'atmósfera',
  autentica: 'auténtica',
  autentico: 'auténtico',
  brujula: 'brújula',
  calida: 'cálida',
  calido: 'cálido',
  camara: 'cámara',
  camaras: 'cámaras',
  capitulo: 'capítulo',
  capitulos: 'capítulos',
  catalogo: 'catálogo',
  centimetro: 'centímetro',
  cinica: 'cínica',
  cinico: 'cínico',
  clasica: 'clásica',
  clasico: 'clásico',
  codigo: 'código',
  codigos: 'códigos',
  craneo: 'cráneo',
  credito: 'crédito',
  crepusculo: 'crepúsculo',
  crepusculos: 'crepúsculos',
  crimenes: 'crímenes',
  cupula: 'cúpula',
  cupulas: 'cúpulas',
  decima: 'décima',
  decimo: 'décimo',
  dialogo: 'diálogo',
  dialogos: 'diálogos',
  dificilmente: 'difícilmente',
  ebano: 'ébano',
  economica: 'económica',
  economico: 'económico',
  epilogo: 'epílogo',
  epoca: 'época',
  epocas: 'épocas',
  espectaculo: 'espectáculo',
  espiritu: 'espíritu',
  espiritus: 'espíritus',
  espontanea: 'espontánea',
  espontaneo: 'espontáneo',
  estetica: 'estética',
  estetico: 'estético',
  eterea: 'etérea',
  etereo: 'etéreo',
  etica: 'ética',
  etico: 'ético',
  examenes: 'exámenes',
  extasis: 'éxtasis',
  facilmente: 'fácilmente',
  fantastica: 'fantástica',
  fantastico: 'fantástico',
  fisica: 'física',
  fisico: 'físico',
  gotica: 'gótica',
  goticas: 'góticas',
  gotico: 'gótico',
  goticos: 'góticos',
  gramatica: 'gramática',
  heroe: 'héroe',
  heroes: 'héroes',
  hipotesis: 'hipótesis',
  historica: 'histórica',
  historico: 'histórico',
  humeda: 'húmeda',
  humedo: 'húmedo',
  identica: 'idéntica',
  identico: 'idéntico',
  imagenes: 'imágenes',
  instantanea: 'instantánea',
  instantaneo: 'instantáneo',
  intima: 'íntima',
  intimas: 'íntimas',
  intimo: 'íntimo',
  intimos: 'íntimos',
  ironica: 'irónica',
  ironico: 'irónico',
  jovenes: 'jóvenes',
  kilometro: 'kilómetro',
  kilometros: 'kilómetros',
  lagrima: 'lágrima',
  lagrimas: 'lágrimas',
  lampara: 'lámpara',
  lamparas: 'lámparas',
  linea: 'línea',
  lineas: 'líneas',
  liquida: 'líquida',
  liquido: 'líquido',
  logica: 'lógica',
  logico: 'lógico',
  lucida: 'lúcida',
  lucido: 'lúcido',
  magica: 'mágica',
  magicas: 'mágicas',
  magico: 'mágico',
  magicos: 'mágicos',
  margenes: 'márgenes',
  maxima: 'máxima',
  maximo: 'máximo',
  merito: 'mérito',
  metodo: 'método',
  metodos: 'métodos',
  microfono: 'micrófono',
  miercoles: 'miércoles',
  minima: 'mínima',
  minimo: 'mínimo',
  mistica: 'mística',
  mistico: 'místico',
  mitica: 'mítica',
  mitico: 'mítico',
  monologo: 'monólogo',
  murcielago: 'murciélago',
  murcielagos: 'murciélagos',
  musculo: 'músculo',
  musculos: 'músculos',
  musica: 'música',
  obstaculo: 'obstáculo',
  oceano: 'océano',
  oceanos: 'océanos',
  onix: 'ónix',
  opalo: 'ópalo',
  optima: 'óptima',
  optimo: 'óptimo',
  oraculo: 'oráculo',
  ordenes: 'órdenes',
  origenes: 'orígenes',
  pagina: 'página',
  paginas: 'páginas',
  pajaro: 'pájaro',
  pajaros: 'pájaros',
  palida: 'pálida',
  palidas: 'pálidas',
  palido: 'pálido',
  palidos: 'pálidos',
  panico: 'pánico',
  parrafo: 'párrafo',
  parrafos: 'párrafos',
  patetica: 'patética',
  patetico: 'patético',
  pelicula: 'película',
  peliculas: 'películas',
  pendulo: 'péndulo',
  periodo: 'período',
  petalo: 'pétalo',
  petalos: 'pétalos',
  poetica: 'poética',
  poetico: 'poético',
  politico: 'político',
  practicamente: 'prácticamente',
  principe: 'príncipe',
  principes: 'príncipes',
  prologo: 'prólogo',
  proposito: 'propósito',
  propositos: 'propósitos',
  proxima: 'próxima',
  proximas: 'próximas',
  proximo: 'próximo',
  proximos: 'próximos',
  psiquica: 'psíquica',
  psiquico: 'psíquico',
  quimica: 'química',
  quimico: 'químico',
  rapida: 'rápida',
  rapidamente: 'rápidamente',
  rapidas: 'rápidas',
  rapido: 'rápido',
  rapidos: 'rápidos',
  relampago: 'relámpago',
  relampagos: 'relámpagos',
  resumenes: 'resúmenes',
  ridicula: 'ridícula',
  ridiculo: 'ridículo',
  rigida: 'rígida',
  rigido: 'rígido',
  romantica: 'romántica',
  romantico: 'romántico',
  sabado: 'sábado',
  sabados: 'sábados',
  satelite: 'satélite',
  septima: 'séptima',
  septimo: 'séptimo',
  silaba: 'sílaba',
  simbolo: 'símbolo',
  simbolos: 'símbolos',
  simultanea: 'simultánea',
  simultaneo: 'simultáneo',
  sinonimo: 'sinónimo',
  sintesis: 'síntesis',
  sintoma: 'síntoma',
  sintomas: 'síntomas',
  solida: 'sólida',
  solido: 'sólido',
  subterranea: 'subterránea',
  subterraneo: 'subterráneo',
  telefono: 'teléfono',
  telefonos: 'teléfonos',
  timida: 'tímida',
  timidas: 'tímidas',
  timido: 'tímido',
  timidos: 'tímidos',
  tipica: 'típica',
  tipico: 'típico',
  tragica: 'trágica',
  tragico: 'trágico',
  tunica: 'túnica',
  tunicas: 'túnicas',
  ultima: 'última',
  ultimamente: 'últimamente',
  ultimas: 'últimas',
  ultimo: 'último',
  ultimos: 'últimos',
  unica: 'única',
  unicamente: 'únicamente',
  unicas: 'únicas',
  unico: 'único',
  unicos: 'únicos',
  vehiculo: 'vehículo',
  vehiculos: 'vehículos',
  vertigo: 'vértigo',
  victima: 'víctima',
  victimas: 'víctimas',
  vinculo: 'vínculo',
  vinculos: 'vínculos',
  volumenes: 'volúmenes',

  // Pretéritos perfectos simples inequívocos (-ió / -ó sin sustantivo homógrafo)
  abrio: 'abrió',
  acepto: 'aceptó',
  acerco: 'acercó',
  admitio: 'admitió',
  advirtio: 'advirtió',
  alejo: 'alejó',
  amanecio: 'amaneció',
  aparecio: 'apareció',
  aprendio: 'aprendió',
  atrapo: 'atrapó',
  aullo: 'aulló',
  balbuceo: 'balbuceó',
  cayo: 'cayó',
  comenzo: 'comenzó',
  comprendio: 'comprendió',
  confeso: 'confesó',
  conocio: 'conoció',
  consiguio: 'consiguió',
  construyo: 'construyó',
  contesto: 'contestó',
  convirtio: 'convirtió',
  corrio: 'corrió',
  crecio: 'creció',
  creyo: 'creyó',
  cubrio: 'cubrió',
  cumplio: 'cumplió',
  decidio: 'decidió',
  desaparecio: 'desapareció',
  descubrio: 'descubrió',
  despidio: 'despidió',
  destruyo: 'destruyó',
  durmio: 'durmió',
  eligio: 'eligió',
  empezo: 'empezó',
  encontro: 'encontró',
  entendio: 'entendió',
  escondio: 'escondió',
  escribio: 'escribió',
  estallo: 'estalló',
  exigio: 'exigió',
  explico: 'explicó',
  gano: 'ganó',
  grabo: 'grabó',
  gruño: 'gruñó',
  gruno: 'gruñó',
  guardo: 'guardó',
  huyo: 'huyó',
  indico: 'indicó',
  insistio: 'insistió',
  latio: 'latió',
  leyo: 'leyó',
  llamo: 'llamó',
  lloro: 'lloró',
  lucho: 'luchó',
  mintio: 'mintió',
  murio: 'murió',
  murmuro: 'murmuró',
  nacio: 'nació',
  nego: 'negó',
  olvido: 'olvidó',
  ordeno: 'ordenó',
  oscurecio: 'oscureció',
  oyo: 'oyó',
  parecio: 'pareció',
  partio: 'partió',
  perdio: 'perdió',
  permitio: 'permitió',
  persiguio: 'persiguió',
  pidio: 'pidió',
  prefirio: 'prefirió',
  pregunto: 'preguntó',
  prometio: 'prometió',
  recibio: 'recibió',
  recordo: 'recordó',
  respondio: 'respondió',
  rompio: 'rompió',
  rugio: 'rugió',
  salio: 'salió',
  señalo: 'señaló',
  siguio: 'siguió',
  sintio: 'sintió',
  solto: 'soltó',
  sonrio: 'sonrió',
  subio: 'subió',
  tartamudeo: 'tartamudeó',
  temblo: 'tembló',
  temio: 'temió',
  vivio: 'vivió',
  volvio: 'volvió',

  // Presente / subjuntivo / condicional inequívocos con tilde
  estan: 'están',
  estaras: 'estarás',
  estaran: 'estarán',
  seras: 'serás',
  seran: 'serán',
  tendras: 'tendrás',
  tendran: 'tendrán',
  podras: 'podrás',
  podran: 'podrán',
  sabras: 'sabrás',
  sabran: 'sabrán',
  querras: 'querrás',
  querran: 'querrán',
  veras: 'verás',
  veran: 'verán',
  oiras: 'oirás',
  oiran: 'oirán',
  vendras: 'vendrás',
  vendran: 'vendrán',
  saldras: 'saldrás',
  saldran: 'saldrán',
  volveras: 'volverás',
  volveran: 'volverán',
};

/**
 * Faltas de ortografía evidentes (b/v, h, s/c/z, g/j y errores de tipeo claros)
 * donde la grafía errónea NO es ninguna palabra válida en español.
 */
const UNAMBIGUOUS_SPELLING: Record<string, { fix: string; reason: string }> = {
  // Uso de B / V
  abentura: { fix: 'aventura', reason: 'Ortografía: se escribe con v (aventura)' },
  absorver: { fix: 'absorber', reason: 'Ortografía: se escribe con b (absorber)' },
  advervio: { fix: 'adverbio', reason: 'Ortografía: se escribe con b (adverbio)' },
  alvergue: { fix: 'albergue', reason: 'Ortografía: se escribe con b (albergue)' },
  andava: { fix: 'andaba', reason: 'Ortografía: terminación -aba con b' },
  andavan: { fix: 'andaban', reason: 'Ortografía: terminación -aban con b' },
  andubo: { fix: 'anduvo', reason: 'Ortografía: se escribe con v (anduvo)' },
  andubieron: { fix: 'anduvieron', reason: 'Ortografía: se escribe con v (anduvieron)' },
  anvos: { fix: 'ambos', reason: 'Ortografía: se escribe mb (ambos)' },
  atrebido: { fix: 'atrevido', reason: 'Ortografía: se escribe con v (atrevido)' },
  avandonar: { fix: 'abandonar', reason: 'Ortografía: se escribe con b (abandonar)' },
  aveja: { fix: 'abeja', reason: 'Ortografía: se escribe con b (abeja)' },
  avismo: { fix: 'abismo', reason: 'Ortografía: se escribe con b (abismo)' },
  bacaciones: { fix: 'vacaciones', reason: 'Ortografía: se escribe con v (vacaciones)' },
  bacio: { fix: 'vacío', reason: 'Ortografía: se escribe con v y tilde (vacío)' },
  baliente: { fix: 'valiente', reason: 'Ortografía: se escribe con v (valiente)' },
  balor: { fix: 'valor', reason: 'Ortografía: se escribe con v (valor)' },
  bampiro: { fix: 'vampiro', reason: 'Ortografía: se escribe con v (vampiro)' },
  banidad: { fix: 'vanidad', reason: 'Ortografía: se escribe con v (vanidad)' },
  barios: { fix: 'varios', reason: 'Ortografía: se escribe con v (varios)' },
  becino: { fix: 'vecino', reason: 'Ortografía: se escribe con v (vecino)' },
  beloz: { fix: 'veloz', reason: 'Ortografía: se escribe con v (veloz)' },
  bencer: { fix: 'vencer', reason: 'Ortografía: se escribe con v (vencer)' },
  benganza: { fix: 'venganza', reason: 'Ortografía: se escribe con v (venganza)' },
  benir: { fix: 'venir', reason: 'Ortografía: se escribe con v (venir)' },
  bentana: { fix: 'ventana', reason: 'Ortografía: se escribe con v (ventana)' },
  bentanas: { fix: 'ventanas', reason: 'Ortografía: se escribe con v (ventanas)' },
  berano: { fix: 'verano', reason: 'Ortografía: se escribe con v (verano)' },
  berdad: { fix: 'verdad', reason: 'Ortografía: se escribe con v (verdad)' },
  berde: { fix: 'verde', reason: 'Ortografía: se escribe con v (verde)' },
  berso: { fix: 'verso', reason: 'Ortografía: se escribe con v (verso)' },
  bestido: { fix: 'vestido', reason: 'Ortografía: se escribe con v (vestido)' },
  biaje: { fix: 'viaje', reason: 'Ortografía: se escribe con v (viaje)' },
  bibia: { fix: 'vivía', reason: 'Ortografía: se escribe con v y tilde (vivía)' },
  bibir: { fix: 'vivir', reason: 'Ortografía: se escribe con v (vivir)' },
  bida: { fix: 'vida', reason: 'Ortografía: se escribe con v (vida)' },
  bieja: { fix: 'vieja', reason: 'Ortografía: se escribe con v (vieja)' },
  biejo: { fix: 'viejo', reason: 'Ortografía: se escribe con v (viejo)' },
  biento: { fix: 'viento', reason: 'Ortografía: se escribe con v (viento)' },
  biernes: { fix: 'viernes', reason: 'Ortografía: se escribe con v (viernes)' },
  biolencia: { fix: 'violencia', reason: 'Ortografía: se escribe con v (violencia)' },
  bisita: { fix: 'visita', reason: 'Ortografía: se escribe con v (visita)' },
  bista: { fix: 'vista', reason: 'Ortografía: se escribe con v (vista)' },
  bivir: { fix: 'vivir', reason: 'Ortografía: se escribe con v (vivir)' },
  bolar: { fix: 'volar', reason: 'Ortografía: se escribe con v (volar)' },
  bolver: { fix: 'volver', reason: 'Ortografía: se escribe con v (volver)' },
  bolveria: { fix: 'volvería', reason: 'Ortografía: se escribe con v y tilde (volvería)' },
  bolvio: { fix: 'volvió', reason: 'Ortografía: se escribe con v y tilde (volvió)' },
  boz: { fix: 'voz', reason: 'Ortografía: se escribe con v (voz)' },
  buelta: { fix: 'vuelta', reason: 'Ortografía: se escribe con v (vuelta)' },
  bueltas: { fix: 'vueltas', reason: 'Ortografía: se escribe con v (vueltas)' },
  buelo: { fix: 'vuelo', reason: 'Ortografía: se escribe con v (vuelo)' },
  buelve: { fix: 'vuelve', reason: 'Ortografía: se escribe con v (vuelve)' },
  buelvo: { fix: 'vuelvo', reason: 'Ortografía: se escribe con v (vuelvo)' },
  buestra: { fix: 'vuestra', reason: 'Ortografía: se escribe con v (vuestra)' },
  buestro: { fix: 'vuestro', reason: 'Ortografía: se escribe con v (vuestro)' },
  caminava: { fix: 'caminaba', reason: 'Ortografía: terminación -aba con b' },
  cantava: { fix: 'cantaba', reason: 'Ortografía: terminación -aba con b' },
  cavallo: { fix: 'caballo', reason: 'Ortografía: se escribe con b (caballo)' },
  caver: { fix: 'caber', reason: 'Ortografía: se escribe con b (caber)' },
  dever: { fix: 'deber', reason: 'Ortografía: se escribe con b (deber)' },
  deveria: { fix: 'debería', reason: 'Ortografía: se escribe con b y tilde (debería)' },
  devia: { fix: 'debía', reason: 'Ortografía: se escribe con b y tilde (debía)' },
  devian: { fix: 'debían', reason: 'Ortografía: se escribe con b y tilde (debían)' },
  ebitar: { fix: 'evitar', reason: 'Ortografía: se escribe con v (evitar)' },
  escrivir: { fix: 'escribir', reason: 'Ortografía: se escribe con b (escribir)' },
  escrivio: { fix: 'escribió', reason: 'Ortografía: se escribe con b y tilde (escribió)' },
  escrivo: { fix: 'escribo', reason: 'Ortografía: se escribe con b (escribo)' },
  estava: { fix: 'estaba', reason: 'Ortografía: terminación -aba con b' },
  estavan: { fix: 'estaban', reason: 'Ortografía: terminación -aban con b' },
  estavas: { fix: 'estabas', reason: 'Ortografía: terminación -abas con b' },
  estavamos: { fix: 'estábamos', reason: 'Ortografía: se escribe con b y tilde (estábamos)' },
  estubieron: { fix: 'estuvieron', reason: 'Ortografía: se escribe con v (estuvieron)' },
  estubimos: { fix: 'estuvimos', reason: 'Ortografía: se escribe con v (estuvimos)' },
  estubiste: { fix: 'estuviste', reason: 'Ortografía: se escribe con v (estuviste)' },
  estubo: { fix: 'estuvo', reason: 'Ortografía: se escribe con v (estuvo)' },
  fabor: { fix: 'favor', reason: 'Ortografía: se escribe con v (favor)' },
  faborecer: { fix: 'favorecer', reason: 'Ortografía: se escribe con v (favorecer)' },
  hablava: { fix: 'hablaba', reason: 'Ortografía: terminación -aba con b' },
  haver: { fix: 'haber', reason: 'Ortografía: se escribe con b (haber)' },
  havia: { fix: 'había', reason: 'Ortografía: se escribe con b y tilde (había)' },
  havian: { fix: 'habían', reason: 'Ortografía: se escribe con b y tilde (habían)' },
  hiba: { fix: 'iba', reason: 'Ortografía: el verbo ir va sin h (iba)' },
  hiban: { fix: 'iban', reason: 'Ortografía: el verbo ir va sin h (iban)' },
  hiva: { fix: 'iba', reason: 'Ortografía: se escribe sin h y con b (iba)' },
  hivamos: { fix: 'íbamos', reason: 'Ortografía: se escribe sin h, con b y tilde (íbamos)' },
  hivan: { fix: 'iban', reason: 'Ortografía: se escribe sin h y con b (iban)' },
  huebo: { fix: 'huevo', reason: 'Ortografía: se escribe con v (huevo)' },
  huebos: { fix: 'huevos', reason: 'Ortografía: se escribe con v (huevos)' },
  imposivle: { fix: 'imposible', reason: 'Ortografía: se escribe con b (imposible)' },
  ivamos: { fix: 'íbamos', reason: 'Ortografía: se escribe con b y tilde (íbamos)' },
  llobizna: { fix: 'llovizna', reason: 'Ortografía: se escribe con v (llovizna)' },
  llorava: { fix: 'lloraba', reason: 'Ortografía: terminación -aba con b' },
  llubia: { fix: 'lluvia', reason: 'Ortografía: se escribe con v (lluvia)' },
  mirava: { fix: 'miraba', reason: 'Ortografía: terminación -aba con b' },
  mober: { fix: 'mover', reason: 'Ortografía: se escribe con v (mover)' },
  mobimiento: { fix: 'movimiento', reason: 'Ortografía: se escribe con v (movimiento)' },
  nobela: { fix: 'novela', reason: 'Ortografía: se escribe con v (novela)' },
  nobia: { fix: 'novia', reason: 'Ortografía: se escribe con v (novia)' },
  nobio: { fix: 'novio', reason: 'Ortografía: se escribe con v (novio)' },
  nuve: { fix: 'nube', reason: 'Ortografía: se escribe con b (nube)' },
  nuves: { fix: 'nubes', reason: 'Ortografía: se escribe con b (nubes)' },
  olbidado: { fix: 'olvidado', reason: 'Ortografía: se escribe con v (olvidado)' },
  olbidar: { fix: 'olvidar', reason: 'Ortografía: se escribe con v (olvidar)' },
  olbido: { fix: 'olvidó', reason: 'Ortografía: se escribe con v y tilde (olvidó)' },
  pabimento: { fix: 'pavimento', reason: 'Ortografía: se escribe con v (pavimento)' },
  pabor: { fix: 'pavor', reason: 'Ortografía: se escribe con v (pavor)' },
  pensava: { fix: 'pensaba', reason: 'Ortografía: terminación -aba con b' },
  posivle: { fix: 'posible', reason: 'Ortografía: se escribe con b (posible)' },
  povre: { fix: 'pobre', reason: 'Ortografía: se escribe con b (pobre)' },
  povreza: { fix: 'pobreza', reason: 'Ortografía: se escribe con b (pobreza)' },
  provar: { fix: 'probar', reason: 'Ortografía: se escribe con b (probar)' },
  prueva: { fix: 'prueba', reason: 'Ortografía: se escribe con b (prueba)' },
  pruevas: { fix: 'pruebas', reason: 'Ortografía: se escribe con b (pruebas)' },
  puevlo: { fix: 'pueblo', reason: 'Ortografía: se escribe con b (pueblo)' },
  recivir: { fix: 'recibir', reason: 'Ortografía: terminación -bir con b' },
  recivio: { fix: 'recibió', reason: 'Ortografía: se escribe con b y tilde (recibió)' },
  savemos: { fix: 'sabemos', reason: 'Ortografía: se escribe con b (sabemos)' },
  saven: { fix: 'saben', reason: 'Ortografía: se escribe con b (saben)' },
  saver: { fix: 'saber', reason: 'Ortografía: se escribe con b (saber)' },
  savido: { fix: 'sabido', reason: 'Ortografía: se escribe con b (sabido)' },
  serbir: { fix: 'servir', reason: 'Ortografía: se escribe con v (servir)' },
  somvra: { fix: 'sombra', reason: 'Ortografía: se escribe mb (sombra)' },
  sonbra: { fix: 'sombra', reason: 'Ortografía: se escribe mb (sombra)' },
  sovre: { fix: 'sobre', reason: 'Ortografía: se escribe con b (sobre)' },
  suabe: { fix: 'suave', reason: 'Ortografía: se escribe con v (suave)' },
  suvir: { fix: 'subir', reason: 'Ortografía: se escribe con b (subir)' },
  suvio: { fix: 'subió', reason: 'Ortografía: se escribe con b y tilde (subió)' },
  tanbien: { fix: 'también', reason: 'Ortografía: se escribe mb y tilde (también)' },
  tanpoco: { fix: 'tampoco', reason: 'Ortografía: se escribe mp (tampoco)' },
  tardava: { fix: 'tardaba', reason: 'Ortografía: terminación -aba con b' },
  travajar: { fix: 'trabajar', reason: 'Ortografía: se escribe con b (trabajar)' },
  travajo: { fix: 'trabajo', reason: 'Ortografía: se escribe con b (trabajo)' },
  tubiera: { fix: 'tuviera', reason: 'Ortografía: se escribe con v (tuviera)' },
  tubieron: { fix: 'tuvieron', reason: 'Ortografía: se escribe con v (tuvieron)' },
  tubimos: { fix: 'tuvimos', reason: 'Ortografía: se escribe con v (tuvimos)' },
  tubiste: { fix: 'tuviste', reason: 'Ortografía: se escribe con v (tuviste)' },
  uniberso: { fix: 'universo', reason: 'Ortografía: se escribe con v (universo)' },
  vailar: { fix: 'bailar', reason: 'Ortografía: se escribe con b (bailar)' },
  vebia: { fix: 'bebía', reason: 'Ortografía: se escribe con b y tilde (bebía)' },
  vellota: { fix: 'bellota', reason: 'Ortografía: se escribe con b (bellota)' },
  vevida: { fix: 'bebida', reason: 'Ortografía: se escribe con b (bebida)' },
  vever: { fix: 'beber', reason: 'Ortografía: se escribe con b (beber)' },
  voca: { fix: 'boca', reason: 'Ortografía: se escribe con b (boca)' },
  vuen: { fix: 'buen', reason: 'Ortografía: se escribe con b (buen)' },
  vuena: { fix: 'buena', reason: 'Ortografía: se escribe con b (buena)' },
  vuenas: { fix: 'buenas', reason: 'Ortografía: se escribe con b (buenas)' },
  vueno: { fix: 'bueno', reason: 'Ortografía: se escribe con b (bueno)' },
  vuenos: { fix: 'buenos', reason: 'Ortografía: se escribe con b (buenos)' },
  vurro: { fix: 'burro', reason: 'Ortografía: se escribe con b (burro)' },

  // Uso de H
  abitacion: { fix: 'habitación', reason: 'Ortografía: lleva h inicial y tilde (habitación)' },
  abitación: { fix: 'habitación', reason: 'Ortografía: lleva h inicial (habitación)' },
  ablaba: { fix: 'hablaba', reason: 'Ortografía: el verbo hablar lleva h' },
  ablar: { fix: 'hablar', reason: 'Ortografía: el verbo hablar lleva h' },
  ablo: { fix: 'habló', reason: 'Ortografía: el verbo hablar lleva h y tilde (habló)' },
  acer: { fix: 'hacer', reason: 'Ortografía: el verbo hacer lleva h' },
  acerlo: { fix: 'hacerlo', reason: 'Ortografía: el verbo hacer lleva h' },
  acerse: { fix: 'hacerse', reason: 'Ortografía: el verbo hacer lleva h' },
  acia: { fix: 'hacia', reason: 'Ortografía: lleva h inicial (hacia)' },
  allazgo: { fix: 'hallazgo', reason: 'Ortografía: lleva h inicial (hallazgo)' },
  almoada: { fix: 'almohada', reason: 'Ortografía: lleva h intercalada (almohada)' },
  ambre: { fix: 'hambre', reason: 'Ortografía: lleva h inicial (hambre)' },
  anelo: { fix: 'anhelo', reason: 'Ortografía: lleva h intercalada (anhelo)' },
  aora: { fix: 'ahora', reason: 'Ortografía: lleva h intercalada (ahora)' },
  avia: { fix: 'había', reason: 'Ortografía: el verbo haber lleva h, b y tilde (había)' },
  avian: { fix: 'habían', reason: 'Ortografía: el verbo haber lleva h, b y tilde (habían)' },
  avido: { fix: 'habido', reason: 'Ortografía: lleva h y b (habido)' },
  avilidad: { fix: 'habilidad', reason: 'Ortografía: lleva h y b (habilidad)' },
  coete: { fix: 'cohete', reason: 'Ortografía: lleva h intercalada (cohete)' },
  desacer: { fix: 'deshacer', reason: 'Ortografía: lleva h intercalada (deshacer)' },
  desizo: { fix: 'deshizo', reason: 'Ortografía: lleva h intercalada (deshizo)' },
  echicera: { fix: 'hechicera', reason: 'Ortografía: lleva h inicial (hechicera)' },
  echicero: { fix: 'hechicero', reason: 'Ortografía: lleva h inicial (hechicero)' },
  echizo: { fix: 'hechizo', reason: 'Ortografía: lleva h inicial (hechizo)' },
  echizos: { fix: 'hechizos', reason: 'Ortografía: lleva h inicial (hechizos)' },
  elada: { fix: 'helada', reason: 'Ortografía: lleva h inicial (helada)' },
  elado: { fix: 'helado', reason: 'Ortografía: lleva h inicial (helado)' },
  erida: { fix: 'herida', reason: 'Ortografía: lleva h inicial (herida)' },
  eridas: { fix: 'heridas', reason: 'Ortografía: lleva h inicial (heridas)' },
  erido: { fix: 'herido', reason: 'Ortografía: lleva h inicial (herido)' },
  ermana: { fix: 'hermana', reason: 'Ortografía: lleva h inicial (hermana)' },
  ermano: { fix: 'hermano', reason: 'Ortografía: lleva h inicial (hermano)' },
  ermanos: { fix: 'hermanos', reason: 'Ortografía: lleva h inicial (hermanos)' },
  ermosa: { fix: 'hermosa', reason: 'Ortografía: lleva h inicial (hermosa)' },
  ermoso: { fix: 'hermoso', reason: 'Ortografía: lleva h inicial (hermoso)' },
  eroe: { fix: 'héroe', reason: 'Ortografía: lleva h inicial y tilde (héroe)' },
  eroina: { fix: 'heroína', reason: 'Ortografía: lleva h inicial y tilde (heroína)' },
  exala: { fix: 'exhala', reason: 'Ortografía: lleva h intercalada (exhala)' },
  exalar: { fix: 'exhalar', reason: 'Ortografía: lleva h intercalada (exhalar)' },
  exalo: { fix: 'exhaló', reason: 'Ortografía: lleva h intercalada y tilde (exhaló)' },
  exibir: { fix: 'exhibir', reason: 'Ortografía: lleva h intercalada (exhibir)' },
  haora: { fix: 'ahora', reason: 'Ortografía: la h va intercalada (ahora)' },
  herror: { fix: 'error', reason: 'Ortografía: error se escribe sin h' },
  hicieron: 'hicieron' === 'hicieron' ? undefined as never : undefined as never,
  icieron: { fix: 'hicieron', reason: 'Ortografía: del verbo hacer, lleva h' },
  icimos: { fix: 'hicimos', reason: 'Ortografía: del verbo hacer, lleva h' },
  iciste: { fix: 'hiciste', reason: 'Ortografía: del verbo hacer, lleva h' },
  ielo: { fix: 'hielo', reason: 'Ortografía: lleva h inicial (hielo)' },
  ierba: { fix: 'hierba', reason: 'Ortografía: lleva h inicial (hierba)' },
  ierro: { fix: 'hierro', reason: 'Ortografía: lleva h inicial (hierro)' },
  ija: { fix: 'hija', reason: 'Ortografía: lleva h inicial (hija)' },
  ijo: { fix: 'hijo', reason: 'Ortografía: lleva h inicial (hijo)' },
  ilo: { fix: 'hilo', reason: 'Ortografía: lleva h inicial (hilo)' },
  inala: { fix: 'inhala', reason: 'Ortografía: lleva h intercalada (inhala)' },
  inalar: { fix: 'inhalar', reason: 'Ortografía: lleva h intercalada (inhalar)' },
  istoria: { fix: 'historia', reason: 'Ortografía: lleva h inicial (historia)' },
  izo: { fix: 'hizo', reason: 'Ortografía: del verbo hacer, lleva h y z (hizo)' },
  ogar: { fix: 'hogar', reason: 'Ortografía: lleva h inicial (hogar)' },
  oja: { fix: 'hoja', reason: 'Ortografía: lleva h inicial (hoja)' },
  ojas: { fix: 'hojas', reason: 'Ortografía: lleva h inicial (hojas)' },
  ombre: { fix: 'hombre', reason: 'Ortografía: lleva h inicial (hombre)' },
  ombres: { fix: 'hombres', reason: 'Ortografía: lleva h inicial (hombres)' },
  ombro: { fix: 'hombro', reason: 'Ortografía: lleva h inicial (hombro)' },
  ombros: { fix: 'hombros', reason: 'Ortografía: lleva h inicial (hombros)' },
  ondo: { fix: 'hondo', reason: 'Ortografía: lleva h inicial (hondo)' },
  onor: { fix: 'honor', reason: 'Ortografía: lleva h inicial (honor)' },
  orrible: { fix: 'horrible', reason: 'Ortografía: lleva h inicial (horrible)' },
  orror: { fix: 'horror', reason: 'Ortografía: lleva h inicial (horror)' },
  prohibicion: { fix: 'prohibición', reason: 'Ortografía: falta tilde (prohibición)' },
  prohivido: { fix: 'prohibido', reason: 'Ortografía: se escribe con b (prohibido)' },
  proibido: { fix: 'prohibido', reason: 'Ortografía: lleva h intercalada (prohibido)' },
  proibir: { fix: 'prohibir', reason: 'Ortografía: lleva h intercalada (prohibir)' },
  proivir: { fix: 'prohibir', reason: 'Ortografía: lleva h intercalada y b (prohibir)' },
  reacer: { fix: 'rehacer', reason: 'Ortografía: lleva h intercalada (rehacer)' },
  ueco: { fix: 'hueco', reason: 'Ortografía: lleva h inicial (hueco)' },
  uella: { fix: 'huella', reason: 'Ortografía: lleva h inicial (huella)' },
  uellas: { fix: 'huellas', reason: 'Ortografía: lleva h inicial (huellas)' },
  uerfano: { fix: 'huérfano', reason: 'Ortografía: lleva h inicial y tilde (huérfano)' },
  ueso: { fix: 'hueso', reason: 'Ortografía: lleva h inicial (hueso)' },
  uesos: { fix: 'huesos', reason: 'Ortografía: lleva h inicial (huesos)' },
  uesped: { fix: 'huésped', reason: 'Ortografía: lleva h inicial y tilde (huésped)' },
  uevo: { fix: 'huevo', reason: 'Ortografía: lleva h inicial (huevo)' },
  uir: { fix: 'huir', reason: 'Ortografía: lleva h inicial (huir)' },
  umana: { fix: 'humana', reason: 'Ortografía: lleva h inicial (humana)' },
  umano: { fix: 'humano', reason: 'Ortografía: lleva h inicial (humano)' },
  umilde: { fix: 'humilde', reason: 'Ortografía: lleva h inicial (humilde)' },
  umo: { fix: 'humo', reason: 'Ortografía: lleva h inicial (humo)' },
  undio: { fix: 'hundió', reason: 'Ortografía: lleva h inicial y tilde (hundió)' },
  undir: { fix: 'hundir', reason: 'Ortografía: lleva h inicial (hundir)' },
  veiculo: { fix: 'vehículo', reason: 'Ortografía: lleva h intercalada y tilde (vehículo)' },
  zanaoria: { fix: 'zanahoria', reason: 'Ortografía: lleva h intercalada (zanahoria)' },

  // Uso de S / C / Z / X / G / J
  agradesco: { fix: 'agradezco', reason: 'Ortografía: se escribe con zc (agradezco)' },
  agradeser: { fix: 'agradecer', reason: 'Ortografía: terminación -ecer con c' },
  amanese: { fix: 'amanece', reason: 'Ortografía: se escribe con c (amanece)' },
  aparese: { fix: 'aparece', reason: 'Ortografía: se escribe con c (aparece)' },
  asemos: { fix: 'hacemos', reason: 'Ortografía: lleva h y c (hacemos)' },
  asen: { fix: 'hacen', reason: 'Ortografía: lleva h y c (hacen)' },
  aser: { fix: 'hacer', reason: 'Ortografía: lleva h y c (hacer)' },
  boces: { fix: 'voces', reason: 'Ortografía: se escribe con v y c (voces)' },
  cabesa: { fix: 'cabeza', reason: 'Ortografía: se escribe con z (cabeza)' },
  cabesas: { fix: 'cabezas', reason: 'Ortografía: se escribe con z (cabezas)' },
  ciguiente: { fix: 'siguiente', reason: 'Ortografía: se escribe con s (siguiente)' },
  conose: { fix: 'conoce', reason: 'Ortografía: se escribe con c (conoce)' },
  conoser: { fix: 'conocer', reason: 'Ortografía: se escribe con c (conocer)' },
  conosia: { fix: 'conocía', reason: 'Ortografía: se escribe con c y tilde (conocía)' },
  conosco: { fix: 'conozco', reason: 'Ortografía: se escribe con zc (conozco)' },
  corage: { fix: 'coraje', reason: 'Ortografía: terminación -aje con j' },
  corason: { fix: 'corazón', reason: 'Ortografía: se escribe con z y tilde (corazón)' },
  corasones: { fix: 'corazones', reason: 'Ortografía: se escribe con z (corazones)' },
  corasón: { fix: 'corazón', reason: 'Ortografía: se escribe con z (corazón)' },
  crese: { fix: 'crece', reason: 'Ortografía: se escribe con c (crece)' },
  crugir: { fix: 'crujir', reason: 'Ortografía: se escribe con j (crujir)' },
  decepcion: { fix: 'decepción', reason: 'Ortografía: falta tilde (decepción)' },
  decicion: { fix: 'decisión', reason: 'Ortografía: se escribe decisión (c / s y tilde)' },
  desalluno: { fix: 'desayuno', reason: 'Ortografía: se escribe con y (desayuno)' },
  desaparese: { fix: 'desaparece', reason: 'Ortografía: se escribe con c (desaparece)' },
  desepcion: { fix: 'decepción', reason: 'Ortografía: se escribe con c y tilde (decepción)' },
  desicion: { fix: 'decisión', reason: 'Ortografía: se escribe decisión (c / s y tilde)' },
  desición: { fix: 'decisión', reason: 'Ortografía: se escribe decisión (c / s)' },
  dirijir: { fix: 'dirigir', reason: 'Ortografía: terminación -gir con g' },
  dise: { fix: 'dice', reason: 'Ortografía: se escribe con c (dice)' },
  disen: { fix: 'dicen', reason: 'Ortografía: se escribe con c (dicen)' },
  disiendo: { fix: 'diciendo', reason: 'Ortografía: se escribe con c (diciendo)' },
  ecencia: { fix: 'esencia', reason: 'Ortografía: se escribe con s y c (esencia)' },
  elejir: { fix: 'elegir', reason: 'Ortografía: terminación -gir con g' },
  elijio: { fix: 'eligió', reason: 'Ortografía: se escribe con g y tilde (eligió)' },
  empesar: { fix: 'empezar', reason: 'Ortografía: se escribe con z (empezar)' },
  empeso: { fix: 'empezó', reason: 'Ortografía: se escribe con z y tilde (empezó)' },
  empiesa: { fix: 'empieza', reason: 'Ortografía: se escribe con z (empieza)' },
  enloqueser: { fix: 'enloquecer', reason: 'Ortografía: terminación -ecer con c' },
  ensima: { fix: 'encima', reason: 'Ortografía: se escribe con c (encima)' },
  entonses: { fix: 'entonces', reason: 'Ortografía: se escribe con c (entonces)' },
  equipage: { fix: 'equipaje', reason: 'Ortografía: terminación -aje con j' },
  escojer: { fix: 'escoger', reason: 'Ortografía: terminación -ger con g' },
  escusa: { fix: 'excusa', reason: 'Ortografía: se escribe con x (excusa)' },
  eselente: { fix: 'excelente', reason: 'Ortografía: se escribe con xc (excelente)' },
  esena: { fix: 'escena', reason: 'Ortografía: se escribe con sc (escena)' },
  esenario: { fix: 'escenario', reason: 'Ortografía: se escribe con sc (escenario)' },
  esenas: { fix: 'escenas', reason: 'Ortografía: se escribe con sc (escenas)' },
  esepcion: { fix: 'excepción', reason: 'Ortografía: se escribe con xc y tilde (excepción)' },
  esige: { fix: 'exige', reason: 'Ortografía: se escribe con x (exige)' },
  esigir: { fix: 'exigir', reason: 'Ortografía: se escribe con x (exigir)' },
  esistencia: { fix: 'existencia', reason: 'Ortografía: se escribe con x (existencia)' },
  esistir: { fix: 'existir', reason: 'Ortografía: se escribe con x (existir)' },
  esito: { fix: 'éxito', reason: 'Ortografía: se escribe con x y tilde (éxito)' },
  espegismo: { fix: 'espejismo', reason: 'Ortografía: se escribe con j (espejismo)' },
  esplicar: { fix: 'explicar', reason: 'Ortografía: se escribe con x (explicar)' },
  esplosion: { fix: 'explosión', reason: 'Ortografía: se escribe con x y tilde (explosión)' },
  espresion: { fix: 'expresión', reason: 'Ortografía: se escribe con x y tilde (expresión)' },
  estender: { fix: 'extender', reason: 'Ortografía: se escribe con x (extender)' },
  estenso: { fix: 'extenso', reason: 'Ortografía: se escribe con x (extenso)' },
  esterior: { fix: 'exterior', reason: 'Ortografía: se escribe con x (exterior)' },
  estraer: { fix: 'extraer', reason: 'Ortografía: se escribe con x (extraer)' },
  estranio: { fix: 'extraño', reason: 'Ortografía: se escribe con x y ñ (extraño)' },
  estrano: { fix: 'extraño', reason: 'Ortografía: se escribe con x y ñ (extraño)' },
  estraño: { fix: 'extraño', reason: 'Ortografía: se escribe con x (extraño)' },
  estremeser: { fix: 'estremecer', reason: 'Ortografía: terminación -ecer con c' },
  estremo: { fix: 'extremo', reason: 'Ortografía: se escribe con x (extremo)' },
  exelente: { fix: 'excelente', reason: 'Ortografía: se escribe con xc (excelente)' },
  exepcion: { fix: 'excepción', reason: 'Ortografía: se escribe con xc y tilde (excepción)' },
  exijir: { fix: 'exigir', reason: 'Ortografía: terminación -gir con g' },
  exito: { fix: 'éxito', reason: 'Ortografía: falta tilde (éxito)' },
  felis: { fix: 'feliz', reason: 'Ortografía: se escribe con z (feliz)' },
  felises: { fix: 'felices', reason: 'Ortografía: se escribe con c (felices)' },
  felisidad: { fix: 'felicidad', reason: 'Ortografía: se escribe con c (felicidad)' },
  felizidad: { fix: 'felicidad', reason: 'Ortografía: ante e/i cambia z por c (felicidad)' },
  finguir: { fix: 'fingir', reason: 'Ortografía: se escribe gi (fingir)' },
  fuersa: { fix: 'fuerza', reason: 'Ortografía: se escribe con z (fuerza)' },
  fuersas: { fix: 'fuerzas', reason: 'Ortografía: se escribe con z (fuerzas)' },
  grasia: { fix: 'gracia', reason: 'Ortografía: se escribe con c (gracia)' },
  grasias: { fix: 'gracias', reason: 'Ortografía: se escribe con c (gracias)' },
  haser: { fix: 'hacer', reason: 'Ortografía: se escribe con c (hacer)' },
  hasiendo: { fix: 'haciendo', reason: 'Ortografía: se escribe con c (haciendo)' },
  hise: { fix: 'hice', reason: 'Ortografía: se escribe con c (hice)' },
  hisieron: { fix: 'hicieron', reason: 'Ortografía: se escribe con c (hicieron)' },
  hiso: { fix: 'hizo', reason: 'Ortografía: se escribe con z (hizo)' },
  hospedage: { fix: 'hospedaje', reason: 'Ortografía: terminación -aje con j' },
  ilucion: { fix: 'ilusión', reason: 'Ortografía: se escribe con s y tilde (ilusión)' },
  imajen: { fix: 'imagen', reason: 'Ortografía: se escribe con g (imagen)' },
  imajenes: { fix: 'imágenes', reason: 'Ortografía: se escribe con g y tilde (imágenes)' },
  jeneral: { fix: 'general', reason: 'Ortografía: se escribe con g (general)' },
  jenio: { fix: 'genio', reason: 'Ortografía: se escribe con g (genio)' },
  jente: { fix: 'gente', reason: 'Ortografía: se escribe con g (gente)' },
  jimnasio: { fix: 'gimnasio', reason: 'Ortografía: se escribe con g (gimnasio)' },
  jirar: { fix: 'girar', reason: 'Ortografía: se escribe con g (girar)' },
  lenguage: { fix: 'lenguaje', reason: 'Ortografía: terminación -aje con j' },
  linage: { fix: 'linaje', reason: 'Ortografía: terminación -aje con j' },
  lus: { fix: 'luz', reason: 'Ortografía: se escribe con z (luz)' },
  luses: { fix: 'luces', reason: 'Ortografía: se escribe con c (luces)' },
  majia: { fix: 'magia', reason: 'Ortografía: se escribe con g (magia)' },
  majico: { fix: 'mágico', reason: 'Ortografía: se escribe con g y tilde (mágico)' },
  marjen: { fix: 'margen', reason: 'Ortografía: se escribe con g (margen)' },
  mensage: { fix: 'mensaje', reason: 'Ortografía: terminación -aje con j' },
  merese: { fix: 'merece', reason: 'Ortografía: se escribe con c (merece)' },
  nase: { fix: 'nace', reason: 'Ortografía: se escribe con c (nace)' },
  nesecita: { fix: 'necesita', reason: 'Ortografía: se escribe con c y s (necesita)' },
  nesecito: { fix: 'necesito', reason: 'Ortografía: se escribe con c y s (necesito)' },
  nesesario: { fix: 'necesario', reason: 'Ortografía: se escribe con c (necesario)' },
  nesesita: { fix: 'necesita', reason: 'Ortografía: se escribe con c (necesita)' },
  nesesito: { fix: 'necesito', reason: 'Ortografía: se escribe con c (necesito)' },
  nosion: { fix: 'noción', reason: 'Ortografía: se escribe con c y tilde (noción)' },
  obedeser: { fix: 'obedecer', reason: 'Ortografía: terminación -ecer con c' },
  ofrese: { fix: 'ofrece', reason: 'Ortografía: se escribe con c (ofrece)' },
  ofreser: { fix: 'ofrecer', reason: 'Ortografía: terminación -ecer con c' },
  orijen: { fix: 'origen', reason: 'Ortografía: se escribe con g (origen)' },
  oscureser: { fix: 'oscurecer', reason: 'Ortografía: terminación -ecer con c' },
  pacion: { fix: 'pasión', reason: 'Ortografía: se escribe con s y tilde (pasión)' },
  paisage: { fix: 'paisaje', reason: 'Ortografía: terminación -aje con j' },
  pajina: { fix: 'página', reason: 'Ortografía: se escribe con g y tilde (página)' },
  parese: { fix: 'parece', reason: 'Ortografía: se escribe con c (parece)' },
  pareser: { fix: 'parecer', reason: 'Ortografía: se escribe con c (parecer)' },
  paresia: { fix: 'parecía', reason: 'Ortografía: se escribe con c y tilde (parecía)' },
  pasiencia: { fix: 'paciencia', reason: 'Ortografía: se escribe con c (paciencia)' },
  pasiensia: { fix: 'paciencia', reason: 'Ortografía: se escribe con c (paciencia)' },
  penso: { fix: 'pensó', reason: 'Falta tilde ortográfica (pensó)' },
  penzar: { fix: 'pensar', reason: 'Ortografía: se escribe con s (pensar)' },
  penzo: { fix: 'pensó', reason: 'Ortografía: se escribe con s y tilde (pensó)' },
  permaneser: { fix: 'permanecer', reason: 'Ortografía: terminación -ecer con c' },
  personage: { fix: 'personaje', reason: 'Ortografía: terminación -aje con j' },
  perteneser: { fix: 'pertenecer', reason: 'Ortografía: terminación -ecer con c' },
  pezar: { fix: 'pesar', reason: 'Ortografía: se escribe con s (pesar)' },
  pocible: { fix: 'posible', reason: 'Ortografía: se escribe con s (posible)' },
  presensia: { fix: 'presencia', reason: 'Ortografía: se escribe con c (presencia)' },
  prinsesa: { fix: 'princesa', reason: 'Ortografía: se escribe con c y s (princesa)' },
  prinsipe: { fix: 'príncipe', reason: 'Ortografía: se escribe con c y tilde (príncipe)' },
  prinzeza: { fix: 'princesa', reason: 'Ortografía: se escribe princesa (c y s)' },
  propocito: { fix: 'propósito', reason: 'Ortografía: se escribe con s y tilde (propósito)' },
  protejer: { fix: 'proteger', reason: 'Ortografía: terminación -ger con g' },
  rason: { fix: 'razón', reason: 'Ortografía: se escribe con z y tilde (razón)' },
  rasones: { fix: 'razones', reason: 'Ortografía: se escribe con z (razones)' },
  rasón: { fix: 'razón', reason: 'Ortografía: se escribe con z (razón)' },
  rechasar: { fix: 'rechazar', reason: 'Ortografía: se escribe con z (rechazar)' },
  rechaso: { fix: 'rechazo', reason: 'Ortografía: se escribe con z (rechazo)' },
  recojer: { fix: 'recoger', reason: 'Ortografía: terminación -ger con g' },
  relijion: { fix: 'religión', reason: 'Ortografía: se escribe con g y tilde (religión)' },
  relog: { fix: 'reloj', reason: 'Ortografía: termina con j (reloj)' },
  respirasion: { fix: 'respiración', reason: 'Ortografía: se escribe con c y tilde (respiración)' },
  rujir: { fix: 'rugir', reason: 'Ortografía: terminación -gir con g' },
  salvage: { fix: 'salvaje', reason: 'Ortografía: terminación -aje con j' },
  sencacion: { fix: 'sensación', reason: 'Ortografía: se escribe con s, c y tilde (sensación)' },
  sensasion: { fix: 'sensación', reason: 'Ortografía: se escribe con c y tilde (sensación)' },
  serca: { fix: 'cerca', reason: 'Ortografía: se escribe con c (cerca)' },
  sercania: { fix: 'cercanía', reason: 'Ortografía: se escribe con c y tilde (cercanía)' },
  sielo: { fix: 'cielo', reason: 'Ortografía: se escribe con c (cielo)' },
  sielos: { fix: 'cielos', reason: 'Ortografía: se escribe con c (cielos)' },
  sierta: { fix: 'cierta', reason: 'Ortografía: se escribe con c (cierta)' },
  sierto: { fix: 'cierto', reason: 'Ortografía: se escribe con c (cierto)' },
  silensio: { fix: 'silencio', reason: 'Ortografía: se escribe con c (silencio)' },
  silensioso: { fix: 'silencioso', reason: 'Ortografía: se escribe con c (silencioso)' },
  sinco: { fix: 'cinco', reason: 'Ortografía: se escribe con c (cinco)' },
  sonriza: { fix: 'sonrisa', reason: 'Ortografía: se escribe con s (sonrisa)' },
  sonrizas: { fix: 'sonrisas', reason: 'Ortografía: se escribe con s (sonrisas)' },
  surjir: { fix: 'surgir', reason: 'Ortografía: terminación -gir con g' },
  suseso: { fix: 'suceso', reason: 'Ortografía: se escribe con c (suceso)' },
  teger: { fix: 'tejer', reason: 'Ortografía: se escribe con j (tejer)' },
  trage: { fix: 'traje', reason: 'Ortografía: terminación -aje con j' },
  tristesa: { fix: 'tristeza', reason: 'Ortografía: terminación -eza con z' },
  tristesas: { fix: 'tristezas', reason: 'Ortografía: se escribe con z (tristezas)' },
  verguensa: { fix: 'vergüenza', reason: 'Ortografía: lleva diéresis y z (vergüenza)' },
  verguenza: { fix: 'vergüenza', reason: 'Ortografía: lleva diéresis sobre la u (vergüenza)' },
  veses: { fix: 'veces', reason: 'Ortografía: se escribe con c (veces)' },
  viage: { fix: 'viaje', reason: 'Ortografía: terminación -aje con j' },
  virjen: { fix: 'virgen', reason: 'Ortografía: se escribe con g (virgen)' },
  visio: { fix: 'vicio', reason: 'Ortografía: se escribe con c (vicio)' },
  vozes: { fix: 'voces', reason: 'Ortografía: ante e cambia z por c (voces)' },
  zaber: { fix: 'saber', reason: 'Ortografía: se escribe con s (saber)' },
  zentimiento: { fix: 'sentimiento', reason: 'Ortografía: se escribe con s (sentimiento)' },
  zentir: { fix: 'sentir', reason: 'Ortografía: se escribe con s (sentir)' },

  // Errores claros de tipeo / inversión
  ahroa: { fix: 'ahora', reason: 'Error de tipeo evidente (ahora)' },
  aohra: { fix: 'ahora', reason: 'Error de tipeo evidente (ahora)' },
  commigo: { fix: 'conmigo', reason: 'Ortografía: se escribe conmigo (nm)' },
  comtigo: { fix: 'contigo', reason: 'Ortografía: se escribe contigo (nt)' },
  cuadno: { fix: 'cuando', reason: 'Error de tipeo evidente (cuando)' },
  cundo: { fix: 'cuando', reason: 'Error de tipeo evidente (cuando)' },
  despeus: { fix: 'después', reason: 'Error de tipeo evidente (después)' },
  despúes: { fix: 'después', reason: 'Tilde mal ubicada: va en la e (después)' },
  poruqe: { fix: 'porque', reason: 'Error de tipeo evidente (porque)' },
  proque: { fix: 'porque', reason: 'Error de tipeo evidente (porque)' },
  qeu: { fix: 'que', reason: 'Error de tipeo evidente (que)' },
  tambein: { fix: 'también', reason: 'Error de tipeo evidente (también)' },
  tamben: { fix: 'también', reason: 'Error de tipeo evidente (también)' },
  tambiéen: { fix: 'también', reason: 'Error de tipeo evidente (también)' },
};

// Clean out placeholder undefined sentinel if any
delete UNAMBIGUOUS_SPELLING.hicieron;

const SPANISH_ABBREVIATIONS = new Set<string>([
  'sr',
  'sra',
  'srta',
  'dr',
  'dra',
  'ud',
  'uds',
  'vd',
  'vds',
  'etc',
  'vs',
  'ej',
  'aprox',
  'pag',
  'pág',
  'cap',
  'vol',
  'art',
  'tel',
  'av',
  'prof',
  'lic',
  'ing',
  'num',
  'núm',
]);

// Verbos en 3.ª persona del singular que tras "el" (sin sustantivo en medio) indican "él"
const THIRD_PERSON_VERBS_AFTER_EL = new Set<string>([
  'es',
  'era',
  'fue',
  'será',
  'sera',
  'sería',
  'seria',
  'está',
  'esta',
  'estaba',
  'estuvo',
  'estará',
  'estara',
  'estaría',
  'ha',
  'había',
  'habia',
  'habrá',
  'habra',
  'habría',
  'habria',
  'tiene',
  'tenía',
  'tenia',
  'tuvo',
  'tendrá',
  'tendra',
  'tendría',
  'tendria',
  'puede',
  'podía',
  'podia',
  'pudo',
  'podrá',
  'podra',
  'podría',
  'podria',
  'quiere',
  'quería',
  'queria',
  'quiso',
  'querrá',
  'querra',
  'querría',
  'sabe',
  'sabía',
  'supo',
  'sabrá',
  'sabra',
  'sabría',
  'sabria',
  'dice',
  'decía',
  'decia',
  'dijo',
  'dirá',
  'dira',
  'diría',
  'hace',
  'hacía',
  'hizo',
  'hará',
  'hara',
  'haría',
  'hacia',
  'va',
  'iba',
  'irá',
  'iría',
  'viene',
  'venía',
  'venia',
  'vino',
  'vendrá',
  'vendria',
  've',
  'veía',
  'veia',
  'vio',
  'verá',
  'veria',
  'oye',
  'oía',
  'oia',
  'oyó',
  'siente',
  'sentía',
  'sentia',
  'sintió',
  'piensa',
  'pensaba',
  'pensó',
  'cree',
  'creía',
  'creia',
  'creyó',
  'parece',
  'parecía',
  'parecia',
  'pareció',
  'necesita',
  'necesitaba',
  'necesitó',
  'odiaba',
  'odió',
  'teme',
  'temía',
  'temia',
  'temió',
  'sonríe',
  'sonreía',
  'sonrió',
  'llora',
  'lloraba',
  'lloró',
  'calla',
  'callaba',
  'calló',
  'susurra',
  'susurraba',
  'susurró',
  'murmura',
  'murmuraba',
  'murmuró',
  'grita',
  'gritaba',
  'gritó',
  'mira',
  'miraba',
  'miró',
  'busca',
  'buscaba',
  'buscó',
  'espera',
  'esperaba',
  'esperó',
  'recuerda',
  'recordaba',
  'recordó',
  'olvida',
  'olvidaba',
  'olvidó',
  'promete',
  'prometía',
  'prometió',
  'miente',
  'mentía',
  'mintió',
  'acepta',
  'aceptaba',
  'aceptó',
  'niega',
  'negaba',
  'negó',
  'se',
  'le',
  'lo',
  'la',
  'me',
  'te',
  'nos',
]);

const NEGATION_OR_ADVERB_BEFORE_VERB = new Set<string>([
  'no',
  'nunca',
  'jamás',
  'jamas',
  'tampoco',
  'ya',
  'siempre',
  'todavía',
  'todavia',
  'aún',
  'aun',
]);

const PREPOSITIONS_BEFORE_PRONOUN = new Set<string>([
  'para',
  'por',
  'sin',
  'con',
  'sobre',
  'hacia',
  'hasta',
  'ante',
  'tras',
  'contra',
  'entre',
  'a',
  'de',
]);

const SECOND_PERSON_VERBS = new Set<string>([
  'eres',
  'estás',
  'estas',
  'tienes',
  'puedes',
  'quieres',
  'sabes',
  'dices',
  'haces',
  'vas',
  'vienes',
  'ves',
  'oyes',
  'sientes',
  'piensas',
  'crees',
  'eras',
  'estabas',
  'tenías',
  'tenias',
  'podías',
  'podias',
  'querías',
  'querias',
  'sabías',
  'sabias',
  'decías',
  'decias',
  'hacías',
  'hacias',
  'ibas',
  'venías',
  'venias',
  'fuiste',
  'estuviste',
  'tuviste',
  'pudiste',
  'quisiste',
  'supiste',
  'dijiste',
  'hiciste',
  'serás',
  'seras',
  'estarás',
  'estaras',
  'tendrás',
  'tendras',
  'podrás',
  'podras',
  'querrás',
  'sabrás',
  'sabras',
]);

const COLLAPSE_DOUBLE_WHITELIST = new Set<string>([
  'que',
  'por',
  'para',
  'con',
  'sin',
  'pero',
  'todo',
  'toda',
  'todos',
  'todas',
  'nada',
  'algo',
  'mucho',
  'mucha',
  'muchos',
  'muchas',
  'poco',
  'poca',
  'siempre',
  'nunca',
  'ahora',
  'después',
  'antes',
  'donde',
  'cuando',
  'como',
  'quien',
  'hola',
  'adiós',
  'bien',
  'mal',
  'solo',
  'sino',
  'luego',
  'entonces',
  'mientras',
  'aunque',
  'porque',
  'también',
  'tampoco',
  'estaba',
  'estaban',
  'tenía',
  'había',
  'dijo',
  'sabía',
  'podía',
  'quería',
  'posible',
  'imposible',
  'necesario',
  'corazón',
  'alma',
  'noche',
  'sangre',
  'sombra',
  'sombras',
  'voz',
  'ojos',
  'manos',
  'labios',
  'fuego',
  'tiempo',
  'mundo',
  'verdad',
  'silencio',
  'amor',
  'dolor',
  'miedo',
  'vida',
  'muerte',
  'cuerpo',
  'piel',
  'puerta',
  'ventana',
  'mirada',
  'sonrisa',
  'palabra',
  'palabras',
  'paso',
  'pasos',
  'momento',
  'persona',
  'gente',
  'mujer',
  'hombre',
  'casa',
  'ciudad',
  'camino',
  'cielo',
  'luz',
  'luna',
  'pasión',
  'razón',
]);

function preserveCase(source: string, targetLower: string): string {
  if (!source) return targetLower;
  if (source === source.toUpperCase() && source !== source.toLowerCase()) {
    return targetLower.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return targetLower[0].toUpperCase() + targetLower.slice(1);
  }
  return targetLower;
}

function buildProtectedTokenSet(protectedTerms: string[] = []): Set<string> {
  const set = new Set<string>();
  for (const term of protectedTerms) {
    const clean = (term || '').trim();
    if (!clean) continue;
    set.add(clean.toLowerCase());
    const parts = clean.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g) || [];
    for (const p of parts) {
      if (p.length >= 2) {
        set.add(p.toLowerCase());
      }
    }
  }
  return set;
}

function getParagraphBounds(text: string): Array<{ index: number; start: number; end: number; content: string }> {
  const result: Array<{ index: number; start: number; end: number; content: string }> = [];
  let start = 0;
  let idx = 0;
  for (let i = 0; i <= text.length; i += 1) {
    if (i === text.length || text[i] === '\n') {
      result.push({
        index: idx,
        start,
        end: i,
        content: text.slice(start, i),
      });
      idx += 1;
      start = i + 1;
    }
  }
  return result;
}

function findParagraphIndex(bounds: Array<{ index: number; start: number; end: number }>, offset: number): number {
  for (const b of bounds) {
    if (offset >= b.start && offset <= b.end) return b.index;
  }
  return 0;
}

function buildContext(text: string, start: number, end: number): { before: string; after: string } {
  const rawBefore = text.slice(Math.max(0, start - 26), start).replace(/\n/g, ' ');
  const rawAfter = text.slice(end, Math.min(text.length, end + 26)).replace(/\n/g, ' ');
  return {
    before: rawBefore.length === 26 ? `…${rawBefore.trimStart()}` : rawBefore,
    after: rawAfter.length === 26 ? `${rawAfter.trimEnd()}…` : rawAfter,
  };
}

function isAtSentenceStart(text: string, wordStart: number): boolean {
  let i = wordStart - 1;
  while (i >= 0 && /[ \t¿¡"«“(\[—]/.test(text[i])) {
    i -= 1;
  }
  if (i < 0) return true;
  if (text[i] === '\n' || text[i] === '\r') return true;
  if (text[i] === '.' || text[i] === '!' || text[i] === '?' || text[i] === ':') {
    return true;
  }
  return false;
}

function detectTypoRepeatedLetters(
  rawWord: string,
  lower: string,
): { replacement: string; reason: string } | null {
  if (SAFE_WORD_ALLOWLIST.has(lower)) return null;

  // 1) Consonante doble al inicio de la palabra (salvo ll/LL)
  const initialDouble = lower.match(/^(?!ll)([bcdfghjkmnpqrstvwxyz])\1([a-záéíóúüñ]{2,})$/);
  if (initialDouble) {
    const collapsed = initialDouble[1] + initialDouble[2];
    const accented = UNAMBIGUOUS_ACCENTS[collapsed] ?? collapsed;
    return {
      replacement: preserveCase(rawWord, accented),
      reason: 'Letra repetida al inicio por error de tipeo',
    };
  }

  // 2) Tres o más consonantes iguales seguidas en cualquier lugar
  const tripleCons = lower.match(/^([a-záéíóúüñ]*?)([bcdfghjklmnpqrstvwxyz])\2{2,}([a-záéíóúüñ]*)$/);
  if (tripleCons) {
    const ch = tripleCons[2];
    const single = `${tripleCons[1]}${ch}${tripleCons[3]}`;
    const accented = UNAMBIGUOUS_ACCENTS[single] ?? single;
    return {
      replacement: preserveCase(rawWord, accented),
      reason: 'Consonante repetida por error de tipeo',
    };
  }

  // 3) Consonantes dobles inválidas en español (no ll, rr, cc, nn) cuando reducida coincide con palabra española conocida
  const invalidDoubles = ['bb', 'dd', 'ff', 'gg', 'hh', 'jj', 'kk', 'mm', 'pp', 'qq', 'ss', 'tt', 'vv', 'ww', 'xx', 'yy', 'zz'];
  for (const dbl of invalidDoubles) {
    if (lower.includes(dbl)) {
      const candidate = lower.replace(new RegExp(dbl, 'g'), dbl[0]);
      const accented = UNAMBIGUOUS_ACCENTS[candidate];
      if (accented) {
        return {
          replacement: preserveCase(rawWord, accented),
          reason: 'Consonante duplicada por error de tipeo',
        };
      }
      if (COLLAPSE_DOUBLE_WHITELIST.has(candidate)) {
        return {
          replacement: preserveCase(rawWord, candidate),
          reason: 'Consonante duplicada por error de tipeo',
        };
      }
    }
  }

  return null;
}

/**
 * Analiza un texto en español 100 % en el navegador y devuelve sugerencias no destructivas,
 * respetando nombres propios, modismos y el glosario privado de la obra.
 */
export function analyzeSpanishText(
  text: string,
  options: AnalyzeSpanishOptions = {},
): SpellSuggestion[] {
  if (!text || !text.trim()) return [];

  const protectedSet = buildProtectedTokenSet(options.protectedTerms);
  const paraBounds = getParagraphBounds(text);
  const suggestions: SpellSuggestion[] = [];

  const pushSuggestion = (
    category: SpellSuggestionCategory,
    categoryLabel: string,
    start: number,
    end: number,
    original: string,
    replacement: string,
    reason: string,
  ) => {
    if (start < 0 || end > text.length || start >= end) return;
    if (original === replacement) return;
    const ctx = buildContext(text, start, end);
    suggestions.push({
      id: `${category}_${start}_${end}_${replacement}`,
      category,
      categoryLabel,
      start,
      end,
      original,
      replacement,
      reason,
      contextBefore: ctx.before,
      contextAfter: ctx.after,
      paragraphIndex: findParagraphIndex(paraBounds, start),
    });
  };

  // =====================================================================
  // PASO 1: Puntuación y Formato Editorial
  // =====================================================================

  // 1a) Espacios dobles accidentales dentro de una misma línea
  const doubleSpaceRegex = /[^\S\r\n]{2,}/g;
  let m: RegExpExecArray | null;
  while ((m = doubleSpaceRegex.exec(text)) !== null) {
    // Ignorar espacios al inicio exacto de un párrafo si el autor indentó manualmente
    const lineStart = text.lastIndexOf('\n', m.index - 1) + 1;
    if (m.index === lineStart) continue;
    pushSuggestion(
      'puntuacion',
      'Puntuación',
      m.index,
      m.index + m[0].length,
      m[0],
      ' ',
      'Espacio doble accidental',
    );
  }

  // 1b) Espacio sobrante antes de coma, punto, ;, :, ?, !
  const spaceBeforePunctRegex = /([^\s\n])([ \t]+)([,.;:?!])(?!\.\.)/g;
  while ((m = spaceBeforePunctRegex.exec(text)) !== null) {
    const start = m.index + m[1].length;
    const end = start + m[2].length + m[3].length;
    pushSuggestion(
      'puntuacion',
      'Puntuación',
      start,
      end,
      m[2] + m[3],
      m[3],
      `Espacio sobrante antes de «${m[3]}»`,
    );
  }

  // 1c) Rayas de diálogo literario (—) al inicio de párrafo o "--" / "—" mal espaciada
  for (const para of paraBounds) {
    const line = para.content;
    if (!line.trim()) continue;
    if (/^\s*(\*{3,}|-{3,}|_{3,})\s*$/.test(line)) continue;

    // Inicio con guión corto: "-Hola" o "- Hola" o "--Hola" o "-- Hola"
    const hyphenDialogue = line.match(/^(\s*)(--|-)([ \t]*)(?=[A-ZÁÉÍÓÚÜÑa-záéíóúüñ¿¡"«])/);
    if (hyphenDialogue) {
      const start = para.start + hyphenDialogue[1].length;
      const tokenLen = hyphenDialogue[2].length + hyphenDialogue[3].length;
      pushSuggestion(
        'puntuacion',
        'Diálogo (—)',
        start,
        start + tokenLen,
        line.slice(hyphenDialogue[1].length, hyphenDialogue[1].length + tokenLen),
        '—',
        'Usar raya de diálogo literario (—) en lugar de guion corto',
      );
    } else {
      // Raya em-dash con espacio después al inicio de diálogo: "— Hola" -> "—Hola"
      const spacedEmDash = line.match(/^(\s*)(—)([ \t]+)(?=[A-ZÁÉÍÓÚÜÑa-záéíóúüñ¿¡"«])/);
      if (spacedEmDash) {
        const start = para.start + spacedEmDash[1].length;
        const tokenLen = spacedEmDash[2].length + spacedEmDash[3].length;
        pushSuggestion(
          'puntuacion',
          'Diálogo (—)',
          start,
          start + tokenLen,
          line.slice(spacedEmDash[1].length, spacedEmDash[1].length + tokenLen),
          '—',
          'En diálogo literario la raya (—) va pegada a la primera palabra',
        );
      }
    }

    // Doble guion "--" dentro del párrafo -> "—"
    const inlineDoubleDash = /(?<!-)--(?!-)/g;
    let dm: RegExpExecArray | null;
    while ((dm = inlineDoubleDash.exec(line)) !== null) {
      // Evitar duplicar si ya se detectó al inicio
      if (dm.index === (line.match(/^\s*/)?.[0].length ?? 0)) continue;
      pushSuggestion(
        'puntuacion',
        'Diálogo (—)',
        para.start + dm.index,
        para.start + dm.index + 2,
        '--',
        '—',
        'Reemplazar doble guion por raya editorial (—)',
      );
    }

    // Inciso con guion corto dentro de diálogo: " —dijo" escrito como " -dijo" o " - dijo"
    const inlineDialogueVerb = /([A-Za-zÁÉÍÓÚÜÑáéíóúüñ.?!,"»])[ \t]+(-)[ \t]*(?=(?:dijo|susurr[oó]|murmur[oó]|pregunt[oó]|respond[ií]o|respondió|grit[oó]|añadi[oó]|exclam[oó]|interrumpi[oó]|musit[oó]|pens[oó]|sonri[oó]|explic[oó]|confes[oó]|contest[oó]|prometi[oó]|admiti[oó])\b)/g;
    let iv: RegExpExecArray | null;
    while ((iv = inlineDialogueVerb.exec(line)) !== null) {
      const dashOffset = line.indexOf('-', iv.index + iv[1].length);
      if (dashOffset >= 0) {
        let replaceEnd = dashOffset + 1;
        while (replaceEnd < line.length && (line[replaceEnd] === ' ' || line[replaceEnd] === '\t')) {
          replaceEnd += 1;
        }
        pushSuggestion(
          'puntuacion',
          'Diálogo (—)',
          para.start + dashOffset,
          para.start + replaceEnd,
          line.slice(dashOffset, replaceEnd),
          '—',
          'Usar raya de inciso literario (—) antes de la acotación',
        );
      }
    }
  }

  // 1d) Signos de apertura obligatorios en español (¿ y ¡)
  for (const para of paraBounds) {
    const line = para.content;
    if (!line.trim()) continue;
    let i = 0;
    while (i < line.length) {
      const ch = line[i];
      if (ch === '?' || ch === '!') {
        const opener = ch === '?' ? '¿' : '¡';
        const otherOpener = ch === '?' ? '¡' : '¿';
        // Saltar cierres múltiples como "??" o "?!"
        let closeEnd = i;
        while (closeEnd + 1 < line.length && (line[closeEnd + 1] === '?' || line[closeEnd + 1] === '!')) {
          closeEnd += 1;
        }

        // Buscar hacia atrás el inicio de la cláusula
        let j = i - 1;
        let foundOpener = false;
        while (j >= 0) {
          const prev = line[j];
          if (prev === opener) {
            foundOpener = true;
            break;
          }
          if (prev === otherOpener && line.slice(i, closeEnd + 1).includes(prev === '¡' ? '!' : '?')) {
            foundOpener = true;
            break;
          }
          if (prev === '.' || prev === '?' || prev === '!' || prev === '…' || prev === ':' || prev === ';' || prev === '—' || prev === '(' || prev === '«' || prev === '"' || prev === '“') {
            j += 1;
            break;
          }
          if (prev === ',') {
            const afterComma = line.slice(j + 1, i).trimStart().toLowerCase();
            if (/^(?:qu[eé]|qui[eé]n(?:es)?|cu[aá]l(?:es)?|cu[aá]ndo|d[oó]nde|ad[oó]nde|c[oó]mo|cu[aá]nt[oa]s?|por qu[eé]|acaso|verdad)\b/.test(afterComma)) {
              j += 1;
              break;
            }
          }
          j -= 1;
        }
        if (j < 0) j = 0;

        if (!foundOpener) {
          // Avanzar los espacios iniciales y posibles guiones de diálogo iniciales
          let insertAt = j;
          while (insertAt < i && (line[insertAt] === ' ' || line[insertAt] === '\t')) {
            insertAt += 1;
          }
          // Si empieza justo con "-" que será convertido a "—", ubicar después del guion
          if (insertAt < i && line[insertAt] === '-') {
            insertAt += 1;
            while (insertAt < i && (line[insertAt] === ' ' || line[insertAt] === '\t')) {
              insertAt += 1;
            }
          }
          if (insertAt < i && /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/.test(line[insertAt])) {
            const nextChar = line[insertAt];
            pushSuggestion(
              'puntuacion',
              'Puntuación',
              para.start + insertAt,
              para.start + insertAt + 1,
              nextChar,
              `${opener}${nextChar}`,
              `Falta el signo de apertura obligatorio «${opener}»`,
            );
          }
        }
        i = closeEnd + 1;
      } else {
        i += 1;
      }
    }
  }

  // 1e) Mayúscula inicial después de punto seguido (.), signo ? o ! y al inicio de párrafo
  for (const para of paraBounds) {
    const line = para.content;
    if (!line.trim()) continue;
    if (/^\s*(\*{3,}|-{3,}|_{3,})\s*$/.test(line)) continue;

    // Al inicio del párrafo (permitiendo espacios, —, -, ¿, ¡, ", «)
    const startLowerMatch = line.match(/^([ \t]*(?:—|--|-)?[ \t]*[¿¡"«“(\[]*)([a-záéíóúüñ])/);
    if (startLowerMatch && startLowerMatch[2]) {
      const charIdx = startLowerMatch[1].length;
      const ch = startLowerMatch[2];
      pushSuggestion(
        'puntuacion',
        'Mayúscula',
        para.start + charIdx,
        para.start + charIdx + 1,
        ch,
        ch.toUpperCase(),
        'El párrafo debe comenzar con mayúscula inicial',
      );
    }

    // Después de . / ! / ? seguido de espacio
    const afterPunctRegex = /([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]*)([.!?])([ \t]+[¿¡"«“(\[]*)([a-záéíóúüñ])/g;
    let ap: RegExpExecArray | null;
    while ((ap = afterPunctRegex.exec(line)) !== null) {
      const prevWord = (ap[1] || '').toLowerCase();
      if (ap[2] === '.' && SPANISH_ABBREVIATIONS.has(prevWord)) continue;
      // Evitar puntos suspensivos ("...") donde puede continuar en minúscula
      if (ap[2] === '.' && ap.index > 0 && line[ap.index + ap[1].length - 1] === '.') continue;
      // Evitar inciso dialogado tras cierre de pregunta/exclamación: "¿Qué dices? —preguntó"
      if (ap[3].includes('—')) continue;

      const charOffsetInLine = ap.index + ap[1].length + ap[2].length + ap[3].length;
      const ch = ap[4];
      pushSuggestion(
        'puntuacion',
        'Mayúscula',
        para.start + charOffsetInLine,
        para.start + charOffsetInLine + 1,
        ch,
        ch.toUpperCase(),
        `Falta mayúscula inicial después de «${ap[2]}»`,
      );
    }
  }

  // 1f) Falta de punto final en párrafos narrativos
  for (const para of paraBounds) {
    const raw = para.content;
    const trimmedRight = raw.replace(/[ \t]+$/, '');
    const trimmed = trimmedRight.trim();
    if (!trimmed) continue;
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed)) continue;
    if (/^(?:cap[ií]tulo|pr[oó]logo|ep[ií]logo|parte|acto|escena)\b/i.test(trimmed)) continue;

    const wordsInPara = trimmed.split(/\s+/).filter(Boolean);
    if (wordsInPara.length < 2) continue;

    const lastChar = trimmedRight[trimmedRight.length - 1];
    if (/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/.test(lastChar)) {
      const endOffset = para.start + trimmedRight.length;
      const lastWordMatch = trimmedRight.match(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+)$/);
      const lastWord = lastWordMatch ? lastWordMatch[1] : lastChar;
      const wordStart = endOffset - lastWord.length;
      pushSuggestion(
        'puntuacion',
        'Puntuación',
        wordStart,
        endOffset,
        lastWord,
        `${lastWord}.`,
        'Falta punto final al cerrar el párrafo',
      );
    }
  }

  // =====================================================================
  // PASO 2: Tildes, Diacríticos Contextuales y Ortografía Evidente
  // =====================================================================
  interface TokenInfo {
    raw: string;
    lower: string;
    start: number;
    end: number;
  }

  const tokens: TokenInfo[] = [];
  const wordRegex = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g;
  while ((m = wordRegex.exec(text)) !== null) {
    tokens.push({
      raw: m[0],
      lower: m[0].toLowerCase(),
      start: m.index,
      end: m.index + m[0].length,
    });
  }

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const tok = tokens[idx];
    const { raw, lower, start, end } = tok;

    // 1. Si existe en el Glosario privado o personajes de la obra -> ignorar por completo
    if (protectedSet.has(lower)) continue;

    // 2. Si está en la lista segura de palabras reales/modismos/homógrafos -> ignorar
    if (SAFE_WORD_ALLOWLIST.has(lower)) continue;

    // 3. Regla de mayúsculas (nombres propios):
    const startsUpper = raw[0] !== raw[0].toLowerCase() && raw[0] === raw[0].toUpperCase();
    const isAllCaps = raw.length > 1 && raw === raw.toUpperCase() && raw !== raw.toLowerCase();
    const atSentenceStart = isAtSentenceStart(text, start);

    // Si empieza con mayúscula en mitad de oración y no es todo mayúsculas, es nombre propio -> ignorar por completo
    if (startsUpper && !isAllCaps && !atSentenceStart) continue;

    // Si empieza con mayúscula al inicio de oración y coincide con un nombre propio común -> ignorar
    if (startsUpper && CAPITALIZED_NAME_GUARD.has(lower)) continue;

    // 4. Reglas contextuales inequívocas (el/él, mas/más, mi/mí, tu/tú)
    const prevTok = idx > 0 ? tokens[idx - 1] : null;
    const nextTok = idx + 1 < tokens.length ? tokens[idx + 1] : null;
    const betweenPrevAndCurr = prevTok ? text.slice(prevTok.end, start) : '';
    const betweenCurrAndNext = nextTok ? text.slice(end, nextTok.start) : text.slice(end);
    const charRightAfter = text[end] ?? '';

    if (lower === 'el') {
      // Caso A: "el" seguido de verbo conjugado claro en 3.ª persona (o adverbio de negación + verbo)
      let isPronounEl = false;
      if (nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext)) {
        if (THIRD_PERSON_VERBS_AFTER_EL.has(nextTok.lower)) {
          isPronounEl = true;
        } else if (
          NEGATION_OR_ADVERB_BEFORE_VERB.has(nextTok.lower) &&
          idx + 2 < tokens.length
        ) {
          const next2 = tokens[idx + 2];
          const gap2 = text.slice(nextTok.end, next2.start);
          if (!/[.,;:!?¿¡\n—]/.test(gap2) && THIRD_PERSON_VERBS_AFTER_EL.has(next2.lower)) {
            isPronounEl = true;
          }
        }
      }

      // Caso B: Preposición + "el" al final de cláusula / antes de puntuación o pausa
      if (
        !isPronounEl &&
        prevTok &&
        PREPOSITIONS_BEFORE_PRONOUN.has(prevTok.lower) &&
        !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) &&
        (charRightAfter === '' ||
          /^[ \t]*(?:[.,;:!?—)\]\n]|$)/.test(text.slice(end, end + 6)))
      ) {
        isPronounEl = true;
      }

      if (isPronounEl) {
        pushSuggestion(
          'tilde',
          'Tilde diacrítica',
          start,
          end,
          raw,
          preserveCase(raw, 'él'),
          'Aquí «él» funciona como pronombre personal y lleva tilde',
        );
        continue;
      }
    }

    if (lower === 'mi') {
      if (
        prevTok &&
        PREPOSITIONS_BEFORE_PRONOUN.has(prevTok.lower) &&
        !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) &&
        (charRightAfter === '' ||
          /^[ \t]*(?:[.,;:!?—)\]\n]|$)/.test(text.slice(end, end + 6)))
      ) {
        pushSuggestion(
          'tilde',
          'Tilde diacrítica',
          start,
          end,
          raw,
          preserveCase(raw, 'mí'),
          'Después de preposición y sin sustantivo, «mí» es pronombre y lleva tilde',
        );
        continue;
      }
    }

    if (lower === 'tu') {
      const followedBy2ndVerb =
        nextTok &&
        !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) &&
        SECOND_PERSON_VERBS.has(nextTok.lower);
      if (followedBy2ndVerb) {
        pushSuggestion(
          'tilde',
          'Tilde diacrítica',
          start,
          end,
          raw,
          preserveCase(raw, 'tú'),
          'Aquí «tú» es pronombre personal y lleva tilde',
        );
        continue;
      }
    }

    if (lower === 'mas') {
      const prevPhrase = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
      const nextPhrase = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
      const isQuantifierMas =
        ['mucho', 'poco', 'nada', 'algo', 'aun', 'aún', 'todavia', 'todavía', 'cada'].includes(prevPhrase) ||
        ['que', 'de', 'tarde', 'temprano', 'lejos', 'cerca', 'fuerte', 'rápido', 'rapido', 'alto', 'bajo', 'grande', 'pequeño', 'oscuro', 'claro', 'frío', 'frio', 'allá', 'alla', 'acá', 'aca', 'o'].includes(nextPhrase);
      if (isQuantifierMas) {
        pushSuggestion(
          'tilde',
          'Tilde diacrítica',
          start,
          end,
          raw,
          preserveCase(raw, 'más'),
          'En comparaciones o adverbio de cantidad, «más» lleva tilde',
        );
        continue;
      }
    }

    // 5. Tildes faltantes inequívocas
    const accentFix = UNAMBIGUOUS_ACCENTS[lower];
    if (accentFix && accentFix !== lower) {
      pushSuggestion(
        'tilde',
        'Tilde',
        start,
        end,
        raw,
        preserveCase(raw, accentFix),
        `Falta tilde ortográfica en «${preserveCase(raw, accentFix)}»`,
      );
      continue;
    }

    // 6. Ortografía evidente (b/v, h, s/c/z, g/j y errores de tipeo claros)
    const spellingEntry = UNAMBIGUOUS_SPELLING[lower];
    if (spellingEntry) {
      pushSuggestion(
        'ortografia',
        'Ortografía',
        start,
        end,
        raw,
        preserveCase(raw, spellingEntry.fix),
        spellingEntry.reason,
      );
      continue;
    }

    // 7. Letras repetidas accidentales (solo consonantes dobles inválidas, nunca palabras reales ni nombres)
    if (!startsUpper) {
      const typoFix = detectTypoRepeatedLetters(raw, lower);
      if (typoFix) {
        pushSuggestion(
          'ortografia',
          'Error de tipeo',
          start,
          end,
          raw,
          typoFix.replacement,
          typoFix.reason,
        );
      }
    }
  }

  // Ordenar por posición y fusionar/resolver solapamientos sin perder correcciones
  suggestions.sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: SpellSuggestion[] = [];
  for (const item of suggestions) {
    const prev = merged[merged.length - 1];
    if (!prev) {
      merged.push(item);
      continue;
    }

    // Mismo span exacto (ej. 'e' -> '¡e' y 'e' -> 'E')
    if (prev.start === item.start && prev.end === item.end) {
      const openerItem = /^[¿¡]/.test(prev.replacement)
        ? prev
        : /^[¿¡]/.test(item.replacement)
          ? item
          : null;
      const capItem =
        prev.categoryLabel === 'Mayúscula'
          ? prev
          : item.categoryLabel === 'Mayúscula'
            ? item
            : null;
      if (openerItem && capItem) {
        const opener = openerItem.replacement[0];
        const upperChar = capItem.replacement;
        merged[merged.length - 1] = {
          ...openerItem,
          id: `punct_cap_${openerItem.start}_${openerItem.end}`,
          replacement: `${opener}${upperChar}`,
          reason: `Falta «${opener}» de apertura y mayúscula inicial`,
        };
        continue;
      }
    }

    // Mayúscula de 1 carácter solapada con palabra completa en el mismo inicio (ej. 'h'->'H' + 'habia'->'había')
    if (prev.start === item.start && prev.end === prev.start + 1 && item.end > item.start + 1) {
      if (prev.categoryLabel === 'Mayúscula' && (item.category === 'tilde' || item.category === 'ortografia')) {
        const capitalizedReplacement =
          item.replacement[0].toUpperCase() + item.replacement.slice(1);
        merged[merged.length - 1] = {
          ...item,
          id: `${item.category}_cap_${item.start}_${item.end}`,
          replacement: capitalizedReplacement,
          reason: `${item.reason} y mayúscula inicial`,
        };
        continue;
      }
      // Ej. opener 'c' -> '¿c' solapado con palabra completa? Normalmente no hace falta fusionar, dejar primero opener y en segunda pasada la palabra
    }

    // Palabra completa + punto final en la misma última palabra del párrafo:
    // Priorizar el punto final para que 'Aplicar todas las tildes y puntos' no dependa de ortografía,
    // o dejar la tilde primero si la última palabra es una tilde (ambas están en 'tildes y puntos').
    if (prev.start < item.end && item.start < prev.end) {
      if (
        prev.reason === 'Falta punto final al cerrar el párrafo' &&
        (item.category === 'tilde' || item.category === 'ortografia')
      ) {
        // Reemplazar con la palabra corregida + '.' si ambas pertenecen a tildes+puntos, o conservar punto final
        if (item.category === 'tilde') {
          merged[merged.length - 1] = {
            ...item,
            id: `tilde_dot_${item.start}_${item.end}`,
            replacement: `${item.replacement}.`,
            reason: `${item.reason} y punto final`,
          };
        }
        continue;
      }
      if (
        item.reason === 'Falta punto final al cerrar el párrafo' &&
        prev.category === 'tilde'
      ) {
        merged[merged.length - 1] = {
          ...prev,
          id: `tilde_dot_${prev.start}_${prev.end}`,
          replacement: `${prev.replacement}.`,
          reason: `${prev.reason} y punto final`,
        };
        continue;
      }
      if (item.reason === 'Falta punto final al cerrar el párrafo' && prev.category === 'ortografia') {
        merged[merged.length - 1] = item;
        continue;
      }
      // Cualquier otro solapamiento: conservar el primero
      continue;
    }

    merged.push(item);
  }

  return merged;
}

/**
 * Aplica un conjunto de sugerencias sobre el texto sin corromper los índices.
 */
export function applySpellSuggestionsBatch(
  text: string,
  suggestions: SpellSuggestion[],
): string {
  if (!suggestions.length) return text;
  const sortedDesc = [...suggestions].sort((a, b) => b.start - a.start);
  let result = text;
  let prevStart = Infinity;

  for (const s of sortedDesc) {
    if (s.end > prevStart) continue; // evitar solapamientos
    if (result.slice(s.start, s.end) !== s.original) continue;
    result = result.slice(0, s.start) + s.replacement + result.slice(s.end);
    prevStart = s.start;
  }
  return result;
}

/**
 * Corrección segura en tiempo real mientras se escribe (solo cuando el interruptor está activado).
 * Corrige únicamente palabras ya cerradas con espacio/puntuación o signos de puntuación claros
 * justo antes del cursor, sin tocar nunca palabras en curso, modismos ni términos del Glosario.
 */
export function applyLiveAutoPunctAndAccents(params: {
  prevText: string;
  nextText: string;
  cursorPos: number;
  protectedTerms?: string[];
}): { text: string; cursorPos: number; changed: boolean } {
  const { prevText, nextText, cursorPos, protectedTerms = [] } = params;

  // Solo actuar cuando se inserta texto (no al borrar) y el cursor está al final de una palabra/signo recién cerrado
  if (nextText.length <= prevText.length || cursorPos <= 0 || cursorPos > nextText.length) {
    return { text: nextText, cursorPos, changed: false };
  }

  const typedChar = nextText[cursorPos - 1];
  if (!/[ .,;:!?\n]/.test(typedChar)) {
    return { text: nextText, cursorPos, changed: false };
  }

  let updated = nextText;
  let newCursor = cursorPos;
  let changed = false;

  // 1) Espacio doble accidental -> espacio simple
  if (typedChar === ' ' && newCursor >= 2 && updated[newCursor - 2] === ' ') {
    const lineStart = updated.lastIndexOf('\n', newCursor - 2) + 1;
    if (newCursor - 2 > lineStart) {
      updated = updated.slice(0, newCursor - 1) + updated.slice(newCursor);
      newCursor -= 1;
      changed = true;
    }
  }

  // 2) Raya de diálogo literario al escribir "- " o "-- " al inicio de párrafo
  if (typedChar === ' ') {
    const lineStart = updated.lastIndexOf('\n', newCursor - 1) + 1;
    const prefix = updated.slice(lineStart, newCursor);
    const dashMatch = prefix.match(/^([ \t]*)(--|-)[ ]$/);
    if (dashMatch) {
      const replaceStart = lineStart + dashMatch[1].length;
      const replaceEnd = newCursor;
      updated = updated.slice(0, replaceStart) + '—' + updated.slice(replaceEnd);
      newCursor = replaceStart + 1;
      changed = true;
    }
  }

  // 3) Tilde segura en la palabra recién cerrada justo antes del delimitador
  const protectedSet = buildProtectedTokenSet(protectedTerms);
  const beforeDelimiter = updated.slice(0, newCursor - 1);
  const wordMatch = beforeDelimiter.match(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)$/);
  if (wordMatch) {
    const rawWord = wordMatch[1];
    const lower = rawWord.toLowerCase();
    const wordStart = beforeDelimiter.length - rawWord.length;
    const startsUpper = rawWord[0] !== rawWord[0].toLowerCase() && rawWord[0] === rawWord[0].toUpperCase();
    const isAllCaps = rawWord.length > 1 && rawWord === rawWord.toUpperCase();
    const atSentenceStart = isAtSentenceStart(updated, wordStart);

    if (
      !protectedSet.has(lower) &&
      !SAFE_WORD_ALLOWLIST.has(lower) &&
      !(startsUpper && !isAllCaps && !atSentenceStart) &&
      !(startsUpper && CAPITALIZED_NAME_GUARD.has(lower))
    ) {
      const accentFix = UNAMBIGUOUS_ACCENTS[lower];
      if (accentFix && accentFix !== lower) {
        const fixedWord = preserveCase(rawWord, accentFix);
        updated =
          updated.slice(0, wordStart) +
          fixedWord +
          updated.slice(wordStart + rawWord.length);
        changed = true;
      }
    }
  }

  // 4) Signo de apertura ¿ / ¡ cuando el autor escribe ? o ! al cerrar la oración
  if (typedChar === '?' || typedChar === '!') {
    const opener = typedChar === '?' ? '¿' : '¡';
    const lineStart = updated.lastIndexOf('\n', newCursor - 1) + 1;
    let j = newCursor - 2;
    let hasOpener = false;
    while (j >= lineStart) {
      const c = updated[j];
      if (c === opener) {
        hasOpener = true;
        break;
      }
      if (c === '.' || c === '?' || c === '!' || c === '…' || c === ':' || c === ';' || c === '—' || c === '(' || c === '«' || c === '"') {
        j += 1;
        break;
      }
      j -= 1;
    }
    if (j < lineStart) j = lineStart;

    if (!hasOpener) {
      let insertAt = j;
      while (insertAt < newCursor - 1 && (updated[insertAt] === ' ' || updated[insertAt] === '\t')) {
        insertAt += 1;
      }
      if (insertAt < newCursor - 1 && /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(updated[insertAt])) {
        updated = updated.slice(0, insertAt) + opener + updated.slice(insertAt);
        newCursor += 1;
        changed = true;
      }
    }
  }

  // 5) Punto final automático al presionar Enter al final de un párrafo narrativo largo (>= 3 palabras)
  if (typedChar === '\n') {
    const prevLineEnd = newCursor - 1;
    const prevLineStart = updated.lastIndexOf('\n', prevLineEnd - 1) + 1;
    const prevLine = updated.slice(prevLineStart, prevLineEnd);
    const trimmedRight = prevLine.replace(/[ \t]+$/, '');
    const trimmed = trimmedRight.trim();
    if (
      trimmed &&
      !/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed) &&
      !/^(?:cap[ií]tulo|pr[oó]logo|ep[ií]logo|parte|acto|escena)\b/i.test(trimmed) &&
      trimmed.split(/\s+/).filter(Boolean).length >= 3 &&
      /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]$/.test(trimmedRight)
    ) {
      const insertPos = prevLineStart + trimmedRight.length;
      updated = updated.slice(0, insertPos) + '.' + updated.slice(insertPos);
      newCursor += 1;
      changed = true;
    }
  }

  // 6) Mayúscula inicial tras ". " / "! " / "? " cuando se completa la primera palabra
  if (typedChar === ' ' && wordMatch) {
    const rawWord = wordMatch[1];
    const wordStart = beforeDelimiter.length - rawWord.length;
    if (/^[a-záéíóúüñ]/.test(rawWord)) {
      const beforeWord = updated.slice(0, wordStart);
      const afterSentencePunct = beforeWord.match(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]*)([.!?])([ \t]+[¿¡"«“(\[]*)$/);
      if (afterSentencePunct) {
        const prevWord = (afterSentencePunct[1] || '').toLowerCase();
        const isEllipsis = afterSentencePunct[2] === '.' && beforeWord.slice(0, afterSentencePunct.index! + afterSentencePunct[1].length).endsWith('.');
        if (!(afterSentencePunct[2] === '.' && SPANISH_ABBREVIATIONS.has(prevWord)) && !isEllipsis) {
          const cap = rawWord[0].toUpperCase() + rawWord.slice(1);
          updated = updated.slice(0, wordStart) + cap + updated.slice(wordStart + rawWord.length);
          changed = true;
        }
      }
    }
  }

  return { text: updated, cursorPos: newCursor, changed };
}

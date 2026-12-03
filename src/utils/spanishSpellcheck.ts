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
 * que JAMÁS deben ser reemplazadas de forma ciega por una lista automática.
 * (Nota: las reglas contextuales explícitas de Paso 4 sí evalúan homógrafos como el/él,
 * esta/está, sabia/sabía, hacia/hacía, echo/hecho, ay/hay/ahí, cayo/cayó cuando el contexto
 * es 100 % inequívoco).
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
  'chévere',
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
  'órale',
  'chido',
  'chida',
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
  'bajón',
  'groso',
  'grosa',
  'zafar',
  'garpa',
  'bondiola',
  'fernet',
  'asado',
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
  'rallo',
  'rayo',
  'halla',
  'haya',
  'asta',
  'hasta',
  'ola',
  'hola',
  'echa',
  'hecha',
  'ora',
  'hora',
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
  'varón',
  'barón',
  'ves',
  'vez',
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
  'enano',
  'enana',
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
  'input',
  'fanpage',
  'unboxing',
  'scion',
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
  // Adverbios, nexos, días y frecuentes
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
  miercoles: 'miércoles',
  ningun: 'ningún',
  ojala: 'ojalá',
  quiza: 'quizá',
  quizas: 'quizás',
  recien: 'recién',
  reves: 'revés',
  sabado: 'sábado',
  sabados: 'sábados',
  segun: 'según',
  tambien: 'también',
  todavia: 'todavía',
  traves: 'través',

  // Agudas inequívocas comunes (además la regla automática de -ción / -sión cubre cientos más)
  acordeon: 'acordeón',
  alacran: 'alacrán',
  aleman: 'alemán',
  algodon: 'algodón',
  almidon: 'almidón',
  anfitrion: 'anfitrión',
  apagon: 'apagón',
  armazon: 'armazón',
  arpon: 'arpón',
  ataud: 'ataúd',
  ataudes: 'ataúdes',
  atracon: 'atracón',
  avion: 'avión',
  bacan: 'bacán',
  bajon: 'bajón',
  balcon: 'balcón',
  bambu: 'bambú',
  baron: 'barón',
  baston: 'bastón',
  baul: 'baúl',
  baules: 'baúles',
  bebes: 'bebés',
  biberon: 'biberón',
  bisturi: 'bisturí',
  botellin: 'botellín',
  botin: 'botín',
  boton: 'botón',
  bufon: 'bufón',
  buzon: 'buzón',
  cafe: 'café',
  cafes: 'cafés',
  cajon: 'cajón',
  callejon: 'callejón',
  calzon: 'calzón',
  camaleon: 'camaleón',
  camaron: 'camarón',
  camion: 'camión',
  campeon: 'campeón',
  caparazon: 'caparazón',
  capitan: 'capitán',
  carbon: 'carbón',
  carmesi: 'carmesí',
  carton: 'cartón',
  caseron: 'caserón',
  chabon: 'chabón',
  chevere: 'chévere',
  chillon: 'chillón',
  cinturon: 'cinturón',
  cipres: 'ciprés',
  colchon: 'colchón',
  colibri: 'colibrí',
  comodin: 'comodín',
  comun: 'común',
  comunion: 'comunión',
  comunmente: 'comúnmente',
  conexion: 'conexión',
  corazon: 'corazón',
  cordon: 'cordón',
  crespon: 'crespón',
  cupon: 'cupón',
  desden: 'desdén',
  desvan: 'desván',
  dormilon: 'dormilón',
  dragon: 'dragón',
  eden: 'edén',
  edredon: 'edredón',
  empujon: 'empujón',
  escalon: 'escalón',
  escorpion: 'escorpión',
  eslabon: 'eslabón',
  faraon: 'faraón',
  fogon: 'fogón',
  frances: 'francés',
  frenesi: 'frenesí',
  galardon: 'galardón',
  galeon: 'galeón',
  gorrion: 'gorrión',
  griton: 'gritón',
  guardian: 'guardián',
  halcon: 'halcón',
  hinchazon: 'hinchazón',
  huracan: 'huracán',
  iman: 'imán',
  ingles: 'inglés',
  interes: 'interés',
  jabali: 'jabalí',
  jabon: 'jabón',
  jamon: 'jamón',
  japones: 'japonés',
  jardin: 'jardín',
  jarron: 'jarrón',
  ladron: 'ladrón',
  latin: 'latín',
  laton: 'latón',
  laud: 'laúd',
  legion: 'legión',
  leon: 'león',
  limon: 'limón',
  liston: 'listón',
  lloron: 'llorón',
  maiz: 'maíz',
  malecon: 'malecón',
  maletin: 'maletín',
  maraton: 'maratón',
  martin: 'martín',
  melon: 'melón',
  menu: 'menú',
  millon: 'millón',
  monton: 'montón',
  moreton: 'moretón',
  neon: 'neón',
  opinion: 'opinión',
  orale: 'órale',
  pabellon: 'pabellón',
  padrisimo: 'padrísimo',
  pais: 'país',
  paises: 'países',
  pantalon: 'pantalón',
  paredon: 'paredón',
  patron: 'patrón',
  peaton: 'peatón',
  peon: 'peón',
  perdon: 'perdón',
  picazon: 'picazón',
  porton: 'portón',
  portugues: 'portugués',
  pulmon: 'pulmón',
  raiz: 'raíz',
  raices: 'raíces',
  raton: 'ratón',
  razon: 'razón',
  reflexion: 'reflexión',
  region: 'región',
  rehen: 'rehén',
  religion: 'religión',
  renglon: 'renglón',
  resbalon: 'resbalón',
  reunion: 'reunión',
  rincon: 'rincón',
  rubi: 'rubí',
  salon: 'salón',
  sarampion: 'sarampión',
  sarten: 'sartén',
  sazon: 'sazón',
  sermon: 'sermón',
  sillon: 'sillón',
  sofa: 'sofá',
  sofas: 'sofás',
  soplon: 'soplón',
  sosten: 'sostén',
  tabu: 'tabú',
  tacon: 'tacón',
  talisman: 'talismán',
  talon: 'talón',
  tapon: 'tapón',
  tazon: 'tazón',
  telon: 'telón',
  tiburon: 'tiburón',
  timon: 'timón',
  tiron: 'tirón',
  tobogan: 'tobogán',
  tropezon: 'tropezón',
  turron: 'turrón',
  union: 'unión',
  vagon: 'vagón',
  varon: 'varón',
  violin: 'violín',
  volcan: 'volcán',

  // Graves con tilde inequívocos + plurales irregulares
  agil: 'ágil',
  agiles: 'ágiles',
  album: 'álbum',
  albumes: 'álbumes',
  angel: 'ángel',
  angeles: 'ángeles',
  arbol: 'árbol',
  arboles: 'árboles',
  azucar: 'azúcar',
  cadaver: 'cadáver',
  cadaveres: 'cadáveres',
  caliz: 'cáliz',
  calices: 'cálices',
  caracter: 'carácter',
  carcel: 'cárcel',
  carceles: 'cárceles',
  cesped: 'césped',
  climax: 'clímax',
  crater: 'cráter',
  crateres: 'cráteres',
  debil: 'débil',
  debiles: 'débiles',
  deficit: 'déficit',
  dificil: 'difícil',
  dificiles: 'difíciles',
  docil: 'dócil',
  dociles: 'dóciles',
  dolar: 'dólar',
  dolares: 'dólares',
  esteril: 'estéril',
  esteriles: 'estériles',
  facil: 'fácil',
  faciles: 'fáciles',
  fenix: 'fénix',
  fertil: 'fértil',
  fertiles: 'fértiles',
  fosil: 'fósil',
  fosiles: 'fósiles',
  fragil: 'frágil',
  fragiles: 'frágiles',
  futil: 'fútil',
  habil: 'hábil',
  habiles: 'hábiles',
  huesped: 'huésped',
  huespedes: 'huéspedes',
  imbecil: 'imbécil',
  imbeciles: 'imbéciles',
  inmovil: 'inmóvil',
  inmoviles: 'inmóviles',
  inutil: 'inútil',
  inutiles: 'inútiles',
  lapiz: 'lápiz',
  lapices: 'lápices',
  lider: 'líder',
  lideres: 'líderes',
  marmol: 'mármol',
  marmoles: 'mármoles',
  martir: 'mártir',
  martires: 'mártires',
  movil: 'móvil',
  moviles: 'móviles',
  nectar: 'néctar',
  poster: 'póster',
  posters: 'pósters',
  simil: 'símil',
  tactil: 'táctil',
  torax: 'tórax',
  trebol: 'trébol',
  treboles: 'tréboles',
  tunel: 'túnel',
  tuneles: 'túneles',
  util: 'útil',
  utiles: 'útiles',

  // Hiatos acentuales inequívocos (-ía, -ío, -úo, verbos imperfectos y condicionales)
  abria: 'abría',
  abrian: 'abrían',
  abrias: 'abrías',
  acudia: 'acudía',
  acudian: 'acudían',
  agonia: 'agonía',
  agonias: 'agonías',
  albedrio: 'albedrío',
  alegria: 'alegría',
  alegrias: 'alegrías',
  amaria: 'amaría',
  amarian: 'amarían',
  anatomia: 'anatomía',
  anarquia: 'anarquía',
  aparecia: 'aparecía',
  aparecian: 'aparecían',
  aprendia: 'aprendía',
  aprendian: 'aprendían',
  ardia: 'ardía',
  ardian: 'ardían',
  armonia: 'armonía',
  armonias: 'armonías',
  atrevia: 'atrevía',
  atrevian: 'atrevían',
  aulla: 'aúlla',
  aullan: 'aúllan',
  ayudaria: 'ayudaría',
  ayudarian: 'ayudarían',
  bateria: 'batería',
  baterias: 'baterías',
  bebia: 'bebía',
  bebian: 'bebían',
  biografia: 'biografía',
  biologia: 'biología',
  brujeria: 'brujería',
  brujerias: 'brujerías',
  buho: 'búho',
  buhos: 'búhos',
  buscaria: 'buscaría',
  buscarian: 'buscarían',
  cabria: 'cabría',
  caia: 'caía',
  caian: 'caían',
  caias: 'caías',
  caida: 'caída',
  caidas: 'caídas',
  caido: 'caído',
  caidos: 'caídos',
  callaria: 'callaría',
  callarian: 'callarían',
  cambiaria: 'cambiaría',
  categoria: 'categoría',
  categorias: 'categorías',
  cercania: 'cercanía',
  cercanias: 'cercanías',
  cirugia: 'cirugía',
  cobardia: 'cobardía',
  cogia: 'cogía',
  cogian: 'cogían',
  comeria: 'comería',
  comia: 'comía',
  comian: 'comían',
  compania: 'compañía',
  compañia: 'compañía',
  comprendia: 'comprendía',
  comprendian: 'comprendían',
  conocia: 'conocía',
  conocian: 'conocían',
  conocias: 'conocías',
  conseguia: 'conseguía',
  conseguian: 'conseguían',
  conseguirian: 'conseguirían',
  construia: 'construía',
  construian: 'construían',
  contaria: 'contaría',
  contendria: 'contendría',
  corria: 'corría',
  corrian: 'corrían',
  corrias: 'corrías',
  cortesia: 'cortesía',
  crecia: 'crecía',
  crecian: 'crecían',
  creeria: 'creería',
  creia: 'creía',
  creian: 'creían',
  creias: 'creías',
  creiamos: 'creíamos',
  crujia: 'crujía',
  crujian: 'crujían',
  cubria: 'cubría',
  cubrian: 'cubrían',
  cumplia: 'cumplía',
  cumplian: 'cumplían',
  daria: 'daría',
  darian: 'darían',
  deberia: 'debería',
  deberiam: 'debería',
  deberiamos: 'deberíamos',
  deberian: 'deberían',
  deberias: 'deberías',
  debia: 'debía',
  debiamos: 'debíamos',
  debian: 'debían',
  debias: 'debías',
  decia: 'decía',
  deciamos: 'decíamos',
  decian: 'decían',
  decias: 'decías',
  decidia: 'decidía',
  decidian: 'decidían',
  defendia: 'defendía',
  dejaria: 'dejaría',
  dejarian: 'dejarían',
  desafio: 'desafío',
  desafios: 'desafíos',
  desaparecia: 'desaparecía',
  desaparecian: 'desaparecían',
  descubria: 'descubría',
  desearia: 'desearía',
  desearian: 'desearían',
  desvario: 'desvarío',
  detendria: 'detendría',
  detenia: 'detenía',
  detenian: 'detenían',
  dia: 'día',
  dias: 'días',
  dinastia: 'dinastía',
  diria: 'diría',
  diriamos: 'diríamos',
  dirian: 'dirían',
  dirias: 'dirías',
  dirigia: 'dirigía',
  dirigian: 'dirigían',
  distopia: 'distopía',
  dolia: 'dolía',
  dolian: 'dolían',
  dormia: 'dormía',
  dormian: 'dormían',
  dormias: 'dormías',
  dormiria: 'dormiría',
  duo: 'dúo',
  economia: 'economía',
  egoista: 'egoísta',
  egoistas: 'egoístas',
  elegia: 'elegía',
  empatia: 'empatía',
  encantaria: 'encantaría',
  encendia: 'encendía',
  encontraria: 'encontraría',
  encontrarian: 'encontrarían',
  energia: 'energía',
  energias: 'energías',
  enfermeria: 'enfermería',
  entendia: 'entendía',
  entendian: 'entendían',
  entenderia: 'entendería',
  entenderian: 'entenderían',
  envia: 'envía',
  envian: 'envían',
  envias: 'envías',
  escalofrio: 'escalofrío',
  escalofrios: 'escalofríos',
  escaparia: 'escaparía',
  escribia: 'escribía',
  escribian: 'escribían',
  escondia: 'escondía',
  escondian: 'escondían',
  esperaria: 'esperaría',
  esperarian: 'esperarían',
  estanteria: 'estantería',
  estaria: 'estaría',
  estariamos: 'estaríamos',
  estarian: 'estarían',
  estarias: 'estarías',
  estremecia: 'estremecía',
  estremecian: 'estremecían',
  exigia: 'exigía',
  exigian: 'exigían',
  existia: 'existía',
  existian: 'existían',
  explicaria: 'explicaría',
  extendia: 'extendía',
  fantasia: 'fantasía',
  fantasias: 'fantasías',
  filosofia: 'filosofía',
  fingia: 'fingía',
  fingian: 'fingían',
  florecia: 'florecía',
  fluia: 'fluía',
  fria: 'fría',
  frias: 'frías',
  frio: 'frío',
  frios: 'fríos',
  galeria: 'galería',
  galerias: 'galerías',
  ganaria: 'ganaría',
  garantia: 'garantía',
  garantias: 'garantías',
  geografia: 'geografía',
  geometria: 'geometría',
  gritaria: 'gritaría',
  gruñia: 'gruñía',
  grunia: 'gruñía',
  guia: 'guía',
  guias: 'guías',
  gustaria: 'gustaría',
  gustarian: 'gustarían',
  habia: 'había',
  habiamos: 'habíamos',
  habian: 'habían',
  habias: 'habías',
  hablaria: 'hablaría',
  hablarian: 'hablarían',
  habria: 'habría',
  habriamos: 'habríamos',
  habrian: 'habrían',
  habrias: 'habrías',
  haciamos: 'hacíamos',
  hacian: 'hacían',
  hacias: 'hacías',
  haria: 'haría',
  hariamos: 'haríamos',
  harian: 'harían',
  harias: 'harías',
  hechiceria: 'hechicería',
  herida: 'herida',
  heroina: 'heroína',
  heroinas: 'heroínas',
  heroismo: 'heroísmo',
  hervia: 'hervía',
  hipocresia: 'hipocresía',
  huia: 'huía',
  huian: 'huían',
  hundia: 'hundía',
  hundian: 'hundían',
  importaria: 'importaría',
  incluia: 'incluía',
  incluian: 'incluían',
  insistia: 'insistía',
  insistian: 'insistían',
  intentaria: 'intentaría',
  iria: 'iría',
  iriamos: 'iríamos',
  irian: 'irían',
  irias: 'irías',
  ironia: 'ironía',
  ironias: 'ironías',
  joyeria: 'joyería',
  judio: 'judío',
  latia: 'latía',
  latian: 'latían',
  leeria: 'leería',
  leia: 'leía',
  leian: 'leían',
  leias: 'leías',
  lejania: 'lejanía',
  libreria: 'librería',
  llegaria: 'llegaría',
  llegarian: 'llegarían',
  llevaria: 'llevaría',
  lloraria: 'lloraría',
  lograria: 'lograría',
  mantendria: 'mantendría',
  mantenia: 'mantenía',
  mantenian: 'mantenían',
  mataria: 'mataría',
  mayoria: 'mayoría',
  melancolia: 'melancolía',
  melodia: 'melodía',
  melodias: 'melodías',
  mentia: 'mentía',
  mentian: 'mentían',
  merecia: 'merecía',
  merecian: 'merecían',
  mia: 'mía',
  mias: 'mías',
  minoria: 'minoría',
  mio: 'mío',
  mios: 'míos',
  miraria: 'miraría',
  monarquia: 'monarquía',
  monotonia: 'monotonía',
  mordia: 'mordía',
  mordian: 'mordían',
  moria: 'moría',
  morian: 'morían',
  moriria: 'moriría',
  moririan: 'morirían',
  movia: 'movía',
  movian: 'movían',
  nacia: 'nacía',
  nacian: 'nacían',
  navio: 'navío',
  necesitaria: 'necesitaría',
  obedecia: 'obedecía',
  obedecian: 'obedecían',
  obtendria: 'obtendría',
  ocurria: 'ocurría',
  ocurriria: 'ocurriría',
  odiaria: 'odiaría',
  ofrecia: 'ofrecía',
  ofrecian: 'ofrecían',
  oia: 'oía',
  oian: 'oían',
  oias: 'oías',
  oido: 'oído',
  oidos: 'oídos',
  oiria: 'oiría',
  olvidaria: 'olvidaría',
  ortografia: 'ortografía',
  osadia: 'osadía',
  oscurecia: 'oscurecía',
  panaderia: 'panadería',
  paraiso: 'paraíso',
  paraisos: 'paraísos',
  pareceria: 'parecería',
  parecia: 'parecía',
  parecian: 'parecían',
  partia: 'partía',
  partian: 'partían',
  pasaria: 'pasaría',
  pasarian: 'pasarían',
  pedia: 'pedía',
  pedian: 'pedían',
  pensaria: 'pensaría',
  perderia: 'perdería',
  perdia: 'perdía',
  perdian: 'perdían',
  permanecia: 'permanecía',
  permanecian: 'permanecían',
  permitia: 'permitía',
  permitian: 'permitían',
  permitiria: 'permitiría',
  perseguia: 'perseguía',
  perseguian: 'perseguían',
  pertenecia: 'pertenecía',
  pertenecian: 'pertenecían',
  podia: 'podía',
  podiamos: 'podíamos',
  podian: 'podían',
  podias: 'podías',
  podria: 'podría',
  podriamos: 'podríamos',
  podrian: 'podrían',
  podrias: 'podrías',
  poesia: 'poesía',
  poesias: 'poesías',
  pondria: 'pondría',
  pondrian: 'pondrían',
  poseia: 'poseía',
  poseian: 'poseían',
  preferia: 'prefería',
  preferian: 'preferían',
  preferiria: 'preferiría',
  pretendia: 'pretendía',
  pretendian: 'pretendían',
  profecia: 'profecía',
  profecias: 'profecías',
  prometia: 'prometía',
  protegeria: 'protegería',
  protegia: 'protegía',
  protegian: 'protegían',
  psicologia: 'psicología',
  quedaria: 'quedaría',
  quedarian: 'quedarían',
  queria: 'quería',
  queriamos: 'queríamos',
  querian: 'querían',
  querias: 'querías',
  querria: 'querría',
  querriamos: 'querríamos',
  querrian: 'querrían',
  querrias: 'querrías',
  rebeldia: 'rebeldía',
  recibia: 'recibía',
  recibian: 'recibían',
  recogia: 'recogía',
  recogian: 'recogían',
  recordaria: 'recordaría',
  reia: 'reía',
  reian: 'reían',
  reias: 'reías',
  reir: 'reír',
  resistia: 'resistía',
  resistian: 'resistían',
  respondia: 'respondía',
  respondian: 'respondían',
  retendria: 'retendría',
  rocio: 'rocío',
  romperia: 'rompería',
  rompia: 'rompía',
  rompian: 'rompían',
  rugia: 'rugía',
  rugian: 'rugían',
  sabiamos: 'sabíamos',
  sabian: 'sabían',
  sabias: 'sabías',
  sabria: 'sabría',
  sabriamos: 'sabríamos',
  sabrian: 'sabrían',
  sabrias: 'sabrías',
  saldria: 'saldría',
  saldrian: 'saldrían',
  salia: 'salía',
  salian: 'salían',
  salias: 'salías',
  salvaia: 'salvaría',
  salvaria: 'salvaría',
  seguia: 'seguía',
  seguian: 'seguían',
  seguiría: 'seguiría',
  seguiria: 'seguiría',
  seguirian: 'seguirían',
  sentia: 'sentía',
  sentiamos: 'sentíamos',
  sentian: 'sentían',
  sentias: 'sentías',
  sentiria: 'sentiría',
  sentirian: 'sentirían',
  seriamos: 'seríamos',
  serian: 'serían',
  serias: 'serías',
  servia: 'servía',
  servian: 'servían',
  simetria: 'simetría',
  sinfonia: 'sinfonía',
  sombria: 'sombría',
  sombrias: 'sombrías',
  sombrio: 'sombrío',
  sombrios: 'sombríos',
  sonrei: 'sonreí',
  sonreia: 'sonreía',
  sonreian: 'sonreían',
  sonreias: 'sonreías',
  sonreir: 'sonreír',
  sonreiria: 'sonreiría',
  sonrie: 'sonríe',
  sonrien: 'sonríen',
  sonries: 'sonríes',
  sonrio: 'sonrió',
  soportaria: 'soportaría',
  sorprendia: 'sorprendía',
  sostendria: 'sostendría',
  sostenia: 'sostenía',
  sostenian: 'sostenían',
  subia: 'subía',
  subian: 'subían',
  sucederia: 'sucedería',
  sucedia: 'sucedía',
  sufria: 'sufría',
  sufrian: 'sufrían',
  sufriria: 'sufriría',
  surgia: 'surgía',
  surgian: 'surgían',
  tardaria: 'tardaría',
  tardio: 'tardío',
  tecnologia: 'tecnología',
  temia: 'temía',
  temian: 'temían',
  tendria: 'tendría',
  tendriamos: 'tendríamos',
  tendrian: 'tendrían',
  tendrias: 'tendrías',
  tenia: 'tenía',
  teniamos: 'teníamos',
  tenian: 'tenían',
  tenias: 'tenías',
  teoria: 'teoría',
  teorias: 'teorías',
  terminaria: 'terminaría',
  tia: 'tía',
  tias: 'tías',
  tio: 'tío',
  tios: 'tíos',
  tirania: 'tiranía',
  tomaria: 'tomaría',
  tonteria: 'tontería',
  tonterias: 'tonterías',
  traeria: 'traería',
  traia: 'traía',
  traian: 'traían',
  utopia: 'utopía',
  vacia: 'vacía',
  vacias: 'vacías',
  vacio: 'vacío',
  vacios: 'vacíos',
  valdria: 'valdría',
  valentia: 'valentía',
  veia: 'veía',
  veiamos: 'veíamos',
  veian: 'veían',
  veias: 'veías',
  vendria: 'vendría',
  vendriamos: 'vendríamos',
  vendrian: 'vendrían',
  vendrias: 'vendrías',
  venia: 'venía',
  veniamos: 'veníamos',
  venian: 'venían',
  venias: 'venías',
  vivia: 'vivía',
  viviamos: 'vivíamos',
  vivian: 'vivían',
  vivias: 'vivías',
  viviria: 'viviría',
  vivirian: 'vivirían',
  volveria: 'volvería',
  volverian: 'volverían',
  volvia: 'volvía',
  volviamos: 'volvíamos',
  volvian: 'volvían',
  volvias: 'volvías',

  // Esdrújulas y sobresdrújulas inequívocas (incluyendo femeninos y plurales)
  acida: 'ácida',
  acido: 'ácido',
  acidos: 'ácidos',
  aerea: 'aérea',
  aereo: 'aéreo',
  aguila: 'águila',
  aguilas: 'águilas',
  alamo: 'álamo',
  algebra: 'álgebra',
  ambar: 'ámbar',
  ambito: 'ámbito',
  analisis: 'análisis',
  angulo: 'ángulo',
  angulos: 'ángulos',
  anonima: 'anónima',
  anonimo: 'anónimo',
  antidoto: 'antídoto',
  antonimo: 'antónimo',
  arabe: 'árabe',
  arabes: 'árabes',
  arbitro: 'árbitro',
  area: 'área',
  areas: 'áreas',
  arida: 'árida',
  arido: 'árido',
  aritmetica: 'aritmética',
  articulo: 'artículo',
  articulos: 'artículos',
  aspera: 'áspera',
  aspero: 'áspero',
  atlantico: 'atlántico',
  atletica: 'atlética',
  atletico: 'atlético',
  atmosfera: 'atmósfera',
  atomo: 'átomo',
  atomos: 'átomos',
  autentica: 'auténtica',
  autentico: 'auténtico',
  automatica: 'automática',
  automatico: 'automático',
  autonoma: 'autónoma',
  autonomo: 'autónomo',
  barbara: 'bárbara',
  barbaro: 'bárbaro',
  basica: 'básica',
  basico: 'básico',
  basicos: 'básicos',
  boveda: 'bóveda',
  bovedas: 'bóvedas',
  brujula: 'brújula',
  brujulas: 'brújulas',
  busqueda: 'búsqueda',
  busquedas: 'búsquedas',
  calida: 'cálida',
  calidas: 'cálidas',
  calido: 'cálido',
  calidos: 'cálidos',
  camara: 'cámara',
  camaras: 'cámaras',
  candida: 'cándida',
  candido: 'cándido',
  cantico: 'cántico',
  caotica: 'caótica',
  caotico: 'caótico',
  capitulo: 'capítulo',
  capitulos: 'capítulos',
  capsula: 'cápsula',
  caratula: 'carátula',
  carismatica: 'carismática',
  carismatico: 'carismático',
  cascara: 'cáscara',
  catalogo: 'catálogo',
  catalogos: 'catálogos',
  catastrofe: 'catástrofe',
  catedra: 'cátedra',
  celula: 'célula',
  celulas: 'células',
  centimetro: 'centímetro',
  centimetros: 'centímetros',
  cinica: 'cínica',
  cinico: 'cínico',
  clasica: 'clásica',
  clasicas: 'clásicas',
  clasico: 'clásico',
  clasicos: 'clásicos',
  clausula: 'cláusula',
  codigo: 'código',
  codigos: 'códigos',
  colera: 'cólera',
  comica: 'cómica',
  comico: 'cómico',
  comoda: 'cómoda',
  comodo: 'cómodo',
  comodos: 'cómodos',
  complice: 'cómplice',
  complices: 'cómplices',
  conyuge: 'cónyuge',
  craneo: 'cráneo',
  craneos: 'cráneos',
  credito: 'crédito',
  creditos: 'créditos',
  crepusculo: 'crepúsculo',
  crepusculos: 'crepúsculos',
  crimenes: 'crímenes',
  cronica: 'crónica',
  cronicas: 'crónicas',
  cupula: 'cúpula',
  cupulas: 'cúpulas',
  cuspide: 'cúspide',
  decada: 'década',
  decadas: 'décadas',
  decima: 'décima',
  decimo: 'décimo',
  desanimo: 'desánimo',
  diabolica: 'diabólica',
  diabolico: 'diabólico',
  diafana: 'diáfana',
  diafano: 'diáfano',
  dialogo: 'diálogo',
  dialogos: 'diálogos',
  diametro: 'diámetro',
  dificilmente: 'difícilmente',
  digito: 'dígito',
  dinamica: 'dinámica',
  dinamico: 'dinámico',
  domestica: 'doméstica',
  domestico: 'doméstico',
  dramatica: 'dramática',
  dramatico: 'dramático',
  ebano: 'ébano',
  eclectica: 'ecléctica',
  eclectico: 'ecléctico',
  ecologica: 'ecológica',
  ecologico: 'ecológico',
  economica: 'económica',
  economico: 'económico',
  elastica: 'elástica',
  elastico: 'elástico',
  electrica: 'eléctrica',
  electrico: 'eléctrico',
  electricos: 'eléctricos',
  enfasis: 'énfasis',
  energica: 'enérgica',
  energico: 'enérgico',
  epilogo: 'epílogo',
  epoca: 'época',
  epocas: 'épocas',
  espectaculo: 'espectáculo',
  espectaculos: 'espectáculos',
  espiritu: 'espíritu',
  espiritus: 'espíritus',
  esplendida: 'espléndida',
  esplendido: 'espléndido',
  espontanea: 'espontánea',
  espontaneo: 'espontáneo',
  estatica: 'estática',
  estatico: 'estático',
  estetica: 'estética',
  estetico: 'estético',
  esteticos: 'estéticos',
  estomago: 'estómago',
  estrepito: 'estrépito',
  estupida: 'estúpida',
  estupidas: 'estúpidas',
  estupido: 'estúpido',
  estupidos: 'estúpidos',
  eterea: 'etérea',
  etereo: 'etéreo',
  etica: 'ética',
  etico: 'ético',
  etnica: 'étnica',
  etnico: 'étnico',
  examenes: 'exámenes',
  excentrica: 'excéntrica',
  excentrico: 'excéntrico',
  exito: 'éxito',
  exitos: 'éxitos',
  exodo: 'éxodo',
  exotica: 'exótica',
  exotico: 'exótico',
  explicita: 'explícita',
  explicito: 'explícito',
  extasis: 'éxtasis',
  fabula: 'fábula',
  facilmente: 'fácilmente',
  fanatica: 'fanática',
  fanatico: 'fanático',
  fantastica: 'fantástica',
  fantasticas: 'fantásticas',
  fantastico: 'fantástico',
  fantasticos: 'fantásticos',
  farmaco: 'fármaco',
  fisica: 'física',
  fisico: 'físico',
  fisicos: 'físicos',
  flacida: 'flácida',
  flacido: 'flácido',
  formula: 'fórmula',
  formulas: 'fórmulas',
  fosforo: 'fósforo',
  frenetica: 'frenética',
  frenetico: 'frenético',
  frivola: 'frívola',
  frivolo: 'frívolo',
  funebre: 'fúnebre',
  funebres: 'fúnebres',
  gargola: 'gárgola',
  gargolas: 'gárgolas',
  genetica: 'genética',
  genetico: 'genético',
  gotica: 'gótica',
  goticas: 'góticas',
  gotico: 'gótico',
  goticos: 'góticos',
  grafica: 'gráfica',
  grafico: 'gráfico',
  gramatica: 'gramática',
  helice: 'hélice',
  heroe: 'héroe',
  heroes: 'héroes',
  higado: 'hígado',
  hipocrita: 'hipócrita',
  hipocritas: 'hipócritas',
  hipotesis: 'hipótesis',
  histerica: 'histérica',
  histerico: 'histérico',
  historica: 'histórica',
  historico: 'histórico',
  historicos: 'históricos',
  humeda: 'húmeda',
  humedas: 'húmedas',
  humedo: 'húmedo',
  humedos: 'húmedos',
  identica: 'idéntica',
  identicas: 'idénticas',
  identico: 'idéntico',
  identicos: 'idénticos',
  idolo: 'ídolo',
  idolos: 'ídolos',
  imagenes: 'imágenes',
  impetu: 'ímpetu',
  implicita: 'implícita',
  implicito: 'implícito',
  incognita: 'incógnita',
  incomoda: 'incómoda',
  incomodo: 'incómodo',
  incomodos: 'incómodos',
  indole: 'índole',
  inedita: 'inédita',
  inedito: 'inédito',
  infima: 'ínfima',
  infimo: 'ínfimo',
  informatica: 'informática',
  inhospita: 'inhóspita',
  inhospito: 'inhóspito',
  instantanea: 'instantánea',
  instantaneo: 'instantáneo',
  integra: 'íntegra',
  integro: 'íntegro',
  intima: 'íntima',
  intimas: 'íntimas',
  intimo: 'íntimo',
  intimos: 'íntimos',
  intrepida: 'intrépida',
  intrepido: 'intrépido',
  ironica: 'irónica',
  ironico: 'irónico',
  jovenes: 'jóvenes',
  jubilo: 'júbilo',
  kilometro: 'kilómetro',
  kilometros: 'kilómetros',
  lagrima: 'lágrima',
  lagrimas: 'lágrimas',
  lampara: 'lámpara',
  lamparas: 'lámparas',
  lapida: 'lápida',
  lapidas: 'lápidas',
  latigo: 'látigo',
  latigos: 'látigos',
  legitima: 'legítima',
  legitimo: 'legítimo',
  lexico: 'léxico',
  linea: 'línea',
  lineas: 'líneas',
  liquida: 'líquida',
  liquido: 'líquido',
  liquidos: 'líquidos',
  lirica: 'lírica',
  lirico: 'lírico',
  logica: 'lógica',
  logico: 'lógico',
  lucida: 'lúcida',
  lucido: 'lúcido',
  lugubre: 'lúgubre',
  lugubres: 'lúgubres',
  lunatica: 'lunática',
  lunatico: 'lunático',
  magica: 'mágica',
  magicas: 'mágicas',
  magico: 'mágico',
  magicos: 'mágicos',
  magnetica: 'magnética',
  magnetico: 'magnético',
  magnifica: 'magnífica',
  magnifico: 'magnífico',
  malevola: 'malévola',
  malevolo: 'malévolo',
  maquina: 'máquina',
  maquinas: 'máquinas',
  margenes: 'márgenes',
  mascara: 'máscara',
  mascaras: 'máscaras',
  matematica: 'matemática',
  matematicas: 'matemáticas',
  maxima: 'máxima',
  maximo: 'máximo',
  mecanica: 'mecánica',
  mecanico: 'mecánico',
  medicos: 'médicos',
  melancolica: 'melancólica',
  melancolico: 'melancólico',
  merito: 'mérito',
  meritos: 'méritos',
  metafora: 'metáfora',
  metaforas: 'metáforas',
  metalica: 'metálica',
  metalico: 'metálico',
  metodo: 'método',
  metodos: 'métodos',
  metrica: 'métrica',
  microfono: 'micrófono',
  microfonos: 'micrófonos',
  minima: 'mínima',
  minimo: 'mínimo',
  minimos: 'mínimos',
  mistica: 'mística',
  mistico: 'místico',
  mitica: 'mítica',
  mitico: 'mítico',
  monologo: 'monólogo',
  monologos: 'monólogos',
  monotona: 'monótona',
  monotono: 'monótono',
  morbida: 'mórbida',
  morbido: 'mórbido',
  multiple: 'múltiple',
  multiples: 'múltiples',
  murcielago: 'murciélago',
  murcielagos: 'murciélagos',
  musculo: 'músculo',
  musculos: 'músculos',
  musica: 'música',
  nauseas: 'náuseas',
  nausea: 'náusea',
  neurotica: 'neurótica',
  neurotico: 'neurótico',
  nivea: 'nívea',
  niveo: 'níveo',
  nomada: 'nómada',
  nostalgica: 'nostálgica',
  nostalgico: 'nostálgico',
  nucleo: 'núcleo',
  nucleos: 'núcleos',
  numeros: 'números',
  obstaculo: 'obstáculo',
  obstaculos: 'obstáculos',
  oceano: 'océano',
  oceanos: 'océanos',
  oleo: 'óleo',
  olimpica: 'olímpica',
  olimpico: 'olímpico',
  onix: 'ónix',
  opalo: 'ópalo',
  opalos: 'ópalos',
  optica: 'óptica',
  optima: 'óptima',
  optimo: 'óptimo',
  oraculo: 'oráculo',
  orbita: 'órbita',
  ordenes: 'órdenes',
  organica: 'orgánica',
  organico: 'orgánico',
  organo: 'órgano',
  organos: 'órganos',
  origenes: 'orígenes',
  orquidea: 'orquídea',
  oxigeno: 'oxígeno',
  pagina: 'página',
  paginas: 'páginas',
  pajaro: 'pájaro',
  pajaros: 'pájaros',
  palida: 'pálida',
  palidas: 'pálidas',
  palido: 'pálido',
  palidos: 'pálidos',
  panico: 'pánico',
  parpado: 'párpado',
  parpados: 'párpados',
  parrafo: 'párrafo',
  parrafos: 'párrafos',
  particula: 'partícula',
  particulas: 'partículas',
  patetica: 'patética',
  patetico: 'patético',
  pelicula: 'película',
  peliculas: 'películas',
  pendulo: 'péndulo',
  peninsula: 'península',
  perimetro: 'perímetro',
  periodo: 'período',
  periodos: 'períodos',
  pesima: 'pésima',
  pesimo: 'pésimo',
  petalo: 'pétalo',
  petalos: 'pétalos',
  picara: 'pícara',
  picaro: 'pícaro',
  pildora: 'píldora',
  piramide: 'pirámide',
  plastica: 'plástica',
  plastico: 'plástico',
  poetica: 'poética',
  poetico: 'poético',
  polemica: 'polémica',
  polemico: 'polémico',
  politica: 'política',
  politico: 'político',
  politicos: 'políticos',
  polvora: 'pólvora',
  pomulo: 'pómulo',
  pomulos: 'pómulos',
  practicamente: 'prácticamente',
  practicos: 'prácticos',
  principe: 'príncipe',
  principes: 'príncipes',
  profuga: 'prófuga',
  profugo: 'prófugo',
  prologo: 'prólogo',
  prologos: 'prólogos',
  proposito: 'propósito',
  propositos: 'propósitos',
  prospera: 'próspera',
  prospero: 'próspero',
  proxima: 'próxima',
  proximas: 'próximas',
  proximo: 'próximo',
  proximos: 'próximos',
  psicologica: 'psicológica',
  psicologico: 'psicológico',
  psiquica: 'psíquica',
  psiquico: 'psíquico',
  publicos: 'públicos',
  purpura: 'púrpura',
  quimica: 'química',
  quimico: 'químico',
  rafaga: 'ráfaga',
  rafagas: 'ráfagas',
  rapida: 'rápida',
  rapidamente: 'rápidamente',
  rapidas: 'rápidas',
  rapido: 'rápido',
  rapidos: 'rápidos',
  relampago: 'relámpago',
  relampagos: 'relámpagos',
  resumenes: 'resúmenes',
  retorica: 'retórica',
  ridicula: 'ridícula',
  ridiculo: 'ridículo',
  rigida: 'rígida',
  rigido: 'rígido',
  romantica: 'romántica',
  romanticas: 'románticas',
  romantico: 'romántico',
  romanticos: 'románticos',
  rotulo: 'rótulo',
  rubrica: 'rúbrica',
  rustica: 'rústica',
  rustico: 'rústico',
  sadica: 'sádica',
  sadico: 'sádico',
  sarcastica: 'sarcástica',
  sarcastico: 'sarcástico',
  satanica: 'satánica',
  satanico: 'satánico',
  satelite: 'satélite',
  satelites: 'satélites',
  semantica: 'semántica',
  septima: 'séptima',
  septimo: 'séptimo',
  silaba: 'sílaba',
  silabas: 'sílabas',
  simbolica: 'simbólica',
  simbolico: 'simbólico',
  simbolo: 'símbolo',
  simbolos: 'símbolos',
  simpatica: 'simpática',
  simpatico: 'simpático',
  simultanea: 'simultánea',
  simultaneo: 'simultáneo',
  sinfonica: 'sinfónica',
  sinfonico: 'sinfónico',
  sinonimo: 'sinónimo',
  sinonimos: 'sinónimos',
  sintesis: 'síntesis',
  sintoma: 'síntoma',
  sintomas: 'síntomas',
  sistematica: 'sistemática',
  sistematico: 'sistemático',
  solida: 'sólida',
  solidas: 'sólidas',
  solido: 'sólido',
  solidos: 'sólidos',
  sotano: 'sótano',
  sotanos: 'sótanos',
  subdita: 'súbdita',
  subdito: 'súbdito',
  subita: 'súbita',
  subitamente: 'súbitamente',
  subito: 'súbito',
  subterranea: 'subterránea',
  subterraneo: 'subterráneo',
  tacita: 'tácita',
  tacito: 'tácito',
  tactica: 'táctica',
  tactico: 'táctico',
  talamo: 'tálamo',
  tecnica: 'técnica',
  tecnicas: 'técnicas',
  tecnico: 'técnico',
  tecnicos: 'técnicos',
  telefono: 'teléfono',
  telefonos: 'teléfonos',
  telegrafo: 'telégrafo',
  tematica: 'temática',
  tematico: 'temático',
  tentaculo: 'tentáculo',
  tentaculos: 'tentáculos',
  timida: 'tímida',
  timidas: 'tímidas',
  timido: 'tímido',
  timidos: 'tímidos',
  timpano: 'tímpano',
  tipica: 'típica',
  tipicas: 'típicas',
  tipico: 'típico',
  tipicos: 'típicos',
  tiranica: 'tiránica',
  tiranico: 'tiránico',
  torax_alt: 'tórax',
  toxica: 'tóxica',
  toxico: 'tóxico',
  tragica: 'trágica',
  tragicas: 'trágicas',
  tragico: 'trágico',
  tragicos: 'trágicos',
  tramite: 'trámite',
  tramites: 'trámites',
  tremula: 'trémula',
  tremulo: 'trémulo',
  triangulo: 'triángulo',
  triangulos: 'triángulos',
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
  valido: 'válido',
  valvula: 'válvula',
  vandalo: 'vándalo',
  vehiculo: 'vehículo',
  vehiculos: 'vehículos',
  vertice: 'vértice',
  vertigo: 'vértigo',
  vibora: 'víbora',
  viboras: 'víboras',
  victima: 'víctima',
  victimas: 'víctimas',
  vinculo: 'vínculo',
  vinculos: 'vínculos',
  virgenes: 'vírgenes',
  vispera: 'víspera',
  visperas: 'vísperas',
  volumenes: 'volúmenes',
  zangano: 'zángano',
  zocalo: 'zócalo',

  // Pretéritos perfectos simples inequívocos (formas sin homógrafo en presente ni sustantivo)
  abrio: 'abrió',
  admitio: 'admitió',
  advirtio: 'advirtió',
  amanecio: 'amaneció',
  aparecio: 'apareció',
  aprendio: 'aprendió',
  balbuceo: 'balbuceó',
  comenzo: 'comenzó',
  comprendio: 'comprendió',
  conocio: 'conoció',
  consiguio: 'consiguió',
  construyo: 'construyó',
  convirtio: 'convirtió',
  corrio: 'corrió',
  crecio: 'creció',
  creyo: 'creyó',
  cubrio: 'cubrió',
  cumplio: 'cumplió',
  decidio: 'decidió',
  defendio: 'defendió',
  desaparecio: 'desapareció',
  descubrio: 'descubrió',
  despidio: 'despidió',
  destruyo: 'destruyó',
  detuvo: 'detuvo',
  durmio: 'durmió',
  eligio: 'eligió',
  empezo: 'empezó',
  encontro: 'encontró',
  entendio: 'entendió',
  escondio: 'escondió',
  escribio: 'escribió',
  estallo: 'estalló',
  estremecio: 'estremeció',
  exigio: 'exigió',
  fingio: 'fingió',
  gruno: 'gruñó',
  gruño: 'gruñó',
  hundio: 'hundió',
  huyo: 'huyó',
  insistio: 'insistió',
  latio: 'latió',
  leyo: 'leyó',
  mintio: 'mintió',
  mordio: 'mordió',
  murio: 'murió',
  murmuro: 'murmuró',
  nacio: 'nació',
  nego: 'negó',
  obedecio: 'obedeció',
  ofrecio: 'ofreció',
  oscurecio: 'oscureció',
  oyo: 'oyó',
  parecio: 'pareció',
  partio: 'partió',
  perdio: 'perdió',
  permanecio: 'permaneció',
  permitio: 'permitió',
  persiguio: 'persiguió',
  pidio: 'pidió',
  prefirio: 'prefirió',
  prometio: 'prometió',
  protegio: 'protegió',
  recibio: 'recibió',
  recogio: 'recogió',
  recordo: 'recordó',
  respondio: 'respondió',
  rompio: 'rompió',
  rugio: 'rugió',
  salio: 'salió',
  siguio: 'siguió',
  sintio: 'sintió',
  solto: 'soltó',
  sorprendio: 'sorprendió',
  subio: 'subió',
  sufrio: 'sufrió',
  surgio: 'surgió',
  tartamudeo: 'tartamudeó',
  temblo: 'tembló',
  temio: 'temió',
  vivio: 'vivió',
  volvio: 'volvió',

  // Imperativos con enclíticos inequívocos frecuentes
  abrazame: 'abrázame',
  acercate: 'acércate',
  alejate: 'aléjate',
  ayudame: 'ayúdame',
  besame: 'bésame',
  callate: 'cállate',
  calmate: 'cálmate',
  creeme: 'créeme',
  cuentame: 'cuéntame',
  cuidate: 'cuídate',
  damelo: 'dámelo',
  darmelo: 'dármelo',
  decirmelo: 'decírmelo',
  dejame: 'déjame',
  despiertate: 'despiértate',
  dimelo: 'dímelo',
  duermete: 'duérmete',
  escuchame: 'escúchame',
  esperame: 'espérame',
  hacermelo: 'hacérmelo',
  levantate: 'levántate',
  llamame: 'llámame',
  llevame: 'llévame',
  mirame: 'mírame',
  olvidame: 'olvídame',
  perdoname: 'perdóname',
  preparate: 'prepárate',
  quedate: 'quédate',
  sientate: 'siéntate',
  sigueme: 'sígueme',
  sueltame: 'suéltame',

  // Presente / futuro inequívocos con tilde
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
  haras: 'harás',
  haran: 'harán',
  diras: 'dirás',
  diran: 'dirán',
  iras: 'irás',
  iran: 'irán',
  daras: 'darás',
  daran: 'darán',
  habra: 'habrá',
  habras: 'habrás',
  habran: 'habrán',

  // Imperfectos adicionales en -ía y pretéritos 1.ª persona (-í / diptongantes -é) sin homógrafos
  atraia: 'atraía',
  atraian: 'atraían',
  cabia: 'cabía',
  cabian: 'cabían',
  elegian: 'elegían',
  lucian: 'lucían',
  metia: 'metía',
  metian: 'metían',
  olia: 'olía',
  olian: 'olían',
  ponia: 'ponía',
  ponian: 'ponían',
  prometian: 'prometían',
  solia: 'solía',
  solian: 'solían',
  valia: 'valía',
  valian: 'valían',
  abri: 'abrí',
  aprendi: 'aprendí',
  bebi: 'bebí',
  cai: 'caí',
  cerre: 'cerré',
  comence: 'comencé',
  comi: 'comí',
  comprendi: 'comprendí',
  conoci: 'conocí',
  consegui: 'conseguí',
  conte: 'conté',
  corri: 'corrí',
  crei: 'creí',
  decidi: 'decidí',
  descubri: 'descubrí',
  desperte: 'desperté',
  dormi: 'dormí',
  elegi: 'elegí',
  empece: 'empecé',
  encontre: 'encontré',
  entendi: 'entendí',
  escribi: 'escribí',
  lei: 'leí',
  menti: 'mentí',
  mori: 'morí',
  mostre: 'mostré',
  naci: 'nací',
  oi: 'oí',
  pedi: 'pedí',
  pense: 'pensé',
  perdi: 'perdí',
  prometi: 'prometí',
  recibi: 'recibí',
  recorde: 'recordé',
  respondi: 'respondí',
  sali: 'salí',
  segui: 'seguí',
  sente: 'senté',
  senti: 'sentí',
  sone: 'soñé',
  soñe: 'soñé',
  subi: 'subí',
  vivi: 'viví',
  volvi: 'volví',
};

delete UNAMBIGUOUS_ACCENTS.detuvo;
delete UNAMBIGUOUS_ACCENTS.herida;
delete UNAMBIGUOUS_ACCENTS.torax_alt;
delete UNAMBIGUOUS_ACCENTS.deberiam;
delete UNAMBIGUOUS_ACCENTS.salvaia;
delete UNAMBIGUOUS_ACCENTS['seguiría'];

/**
 * Faltas de ortografía evidentes (b/v, h, s/c/z, g/j, rr/r, ñ y errores de tipeo claros)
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
  balla: { fix: 'vaya', reason: 'Ortografía: del verbo ir se escribe con v y y (vaya)' },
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
  iva: { fix: 'iba', reason: 'Ortografía: el verbo ir se escribe con b (iba)' },
  ivamos: { fix: 'íbamos', reason: 'Ortografía: se escribe con b y tilde (íbamos)' },
  ivan: { fix: 'iban', reason: 'Ortografía: se escribe con b (iban)' },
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
  savia: { fix: 'sabía', reason: 'Ortografía: se escribe con b y tilde (sabía)' },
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
  haiga: { fix: 'haya', reason: 'Ortografía: forma correcta del verbo haber (haya)' },
  haora: { fix: 'ahora', reason: 'Ortografía: la h va intercalada (ahora)' },
  herror: { fix: 'error', reason: 'Ortografía: error se escribe sin h' },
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
  iso: { fix: 'hizo', reason: 'Ortografía: del verbo hacer, lleva h y z (hizo)' },
  istoria: { fix: 'historia', reason: 'Ortografía: lleva h inicial (historia)' },
  izo: { fix: 'hizo', reason: 'Ortografía: del verbo hacer, lleva h y z (hizo)' },
  llendo: { fix: 'yendo', reason: 'Ortografía: gerundio de ir se escribe con y (yendo)' },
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
  preveer: { fix: 'prever', reason: 'Ortografía: se escribe con una sola e (prever)' },
  prohibicion: { fix: 'prohibición', reason: 'Ortografía: falta tilde (prohibición)' },
  prohivido: { fix: 'prohibido', reason: 'Ortografía: se escribe con b (prohibido)' },
  proibido: { fix: 'prohibido', reason: 'Ortografía: lleva h intercalada (prohibido)' },
  proibir: { fix: 'prohibir', reason: 'Ortografía: lleva h intercalada (prohibir)' },
  proivir: { fix: 'prohibir', reason: 'Ortografía: lleva h intercalada y b (prohibir)' },
  reacer: { fix: 'rehacer', reason: 'Ortografía: lleva h intercalada (rehacer)' },
  ubo: { fix: 'hubo', reason: 'Ortografía: del verbo haber lleva h (hubo)' },
  ubiera: { fix: 'hubiera', reason: 'Ortografía: del verbo haber lleva h (hubiera)' },
  ubiese: { fix: 'hubiese', reason: 'Ortografía: del verbo haber lleva h (hubiese)' },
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

  // Uso de S / C / Z / X / G / J / RR / Ñ
  acontesimiento: { fix: 'acontecimiento', reason: 'Ortografía: se escribe con c (acontecimiento)' },
  agradesco: { fix: 'agradezco', reason: 'Ortografía: se escribe con zc (agradezco)' },
  agradeser: { fix: 'agradecer', reason: 'Ortografía: terminación -ecer con c' },
  agregla: { fix: 'arregla', reason: 'Error de tipeo evidente (arregla)' },
  amanese: { fix: 'amanece', reason: 'Ortografía: se escribe con c (amanece)' },
  aparese: { fix: 'aparece', reason: 'Ortografía: se escribe con c (aparece)' },
  aregla: { fix: 'arregla', reason: 'Ortografía: se escribe con rr (arregla)' },
  areglar: { fix: 'arreglar', reason: 'Ortografía: se escribe con rr (arreglar)' },
  areglo: { fix: 'arreglo', reason: 'Ortografía: se escribe con rr (arreglo)' },
  asemos: { fix: 'hacemos', reason: 'Ortografía: lleva h y c (hacemos)' },
  asen: { fix: 'hacen', reason: 'Ortografía: lleva h y c (hacen)' },
  aser: { fix: 'hacer', reason: 'Ortografía: lleva h y c (hacer)' },
  boces: { fix: 'voces', reason: 'Ortografía: se escribe con v y c (voces)' },
  cabesa: { fix: 'cabeza', reason: 'Ortografía: se escribe con z (cabeza)' },
  cabesas: { fix: 'cabezas', reason: 'Ortografía: se escribe con z (cabezas)' },
  carino: { fix: 'cariño', reason: 'Ortografía: lleva ñ (cariño)' },
  ciguiente: { fix: 'siguiente', reason: 'Ortografía: se escribe con s (siguiente)' },
  cojer: { fix: 'coger', reason: 'Ortografía: se escribe con g (coger)' },
  cojio: { fix: 'cogió', reason: 'Ortografía: se escribe con g y tilde (cogió)' },
  companera: { fix: 'compañera', reason: 'Ortografía: lleva ñ (compañera)' },
  companeras: { fix: 'compañeras', reason: 'Ortografía: lleva ñ (compañeras)' },
  companero: { fix: 'compañero', reason: 'Ortografía: lleva ñ (compañero)' },
  companeros: { fix: 'compañeros', reason: 'Ortografía: lleva ñ (compañeros)' },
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
  esandalo: { fix: 'escándalo', reason: 'Error de tipeo / falta tilde (escándalo)' },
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
  espanol: { fix: 'español', reason: 'Ortografía: lleva ñ (español)' },
  espanola: { fix: 'española', reason: 'Ortografía: lleva ñ (española)' },
  espegismo: { fix: 'espejismo', reason: 'Ortografía: se escribe con j (espejismo)' },
  esplicar: { fix: 'explicar', reason: 'Ortografía: se escribe con x (explicar)' },
  esplosion: { fix: 'explosión', reason: 'Ortografía: se escribe con x y tilde (explosión)' },
  espresion: { fix: 'expresión', reason: 'Ortografía: se escribe con x y tilde (expresión)' },
  estender: { fix: 'extender', reason: 'Ortografía: se escribe con x (extender)' },
  estenso: { fix: 'extenso', reason: 'Ortografía: se escribe con x (extenso)' },
  esterior: { fix: 'exterior', reason: 'Ortografía: se escribe con x (exterior)' },
  estraer: { fix: 'extraer', reason: 'Ortografía: se escribe con x (extraer)' },
  estrana: { fix: 'extraña', reason: 'Ortografía: se escribe con x y ñ (extraña)' },
  estranio: { fix: 'extraño', reason: 'Ortografía: se escribe con x y ñ (extraño)' },
  estrano: { fix: 'extraño', reason: 'Ortografía: se escribe con x y ñ (extraño)' },
  estraño: { fix: 'extraño', reason: 'Ortografía: se escribe con x (extraño)' },
  estremeser: { fix: 'estremecer', reason: 'Ortografía: terminación -ecer con c' },
  estremo: { fix: 'extremo', reason: 'Ortografía: se escribe con x (extremo)' },
  exelente: { fix: 'excelente', reason: 'Ortografía: se escribe con xc (excelente)' },
  exepcion: { fix: 'excepción', reason: 'Ortografía: se escribe con xc y tilde (excepción)' },
  exijir: { fix: 'exigir', reason: 'Ortografía: terminación -gir con g' },
  extrana: { fix: 'extraña', reason: 'Ortografía: lleva ñ (extraña)' },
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
  manana: { fix: 'mañana', reason: 'Ortografía: lleva ñ (mañana)' },
  marjen: { fix: 'margen', reason: 'Ortografía: se escribe con g (margen)' },
  mensage: { fix: 'mensaje', reason: 'Ortografía: terminación -aje con j' },
  merese: { fix: 'merece', reason: 'Ortografía: se escribe con c (merece)' },
  montana: { fix: 'montaña', reason: 'Ortografía: lleva ñ (montaña)' },
  montanas: { fix: 'montañas', reason: 'Ortografía: lleva ñ (montañas)' },
  nase: { fix: 'nace', reason: 'Ortografía: se escribe con c (nace)' },
  nesecita: { fix: 'necesita', reason: 'Ortografía: se escribe con c y s (necesita)' },
  nesecito: { fix: 'necesito', reason: 'Ortografía: se escribe con c y s (necesito)' },
  nesesario: { fix: 'necesario', reason: 'Ortografía: se escribe con c (necesario)' },
  nesesita: { fix: 'necesita', reason: 'Ortografía: se escribe con c (necesita)' },
  nesesito: { fix: 'necesito', reason: 'Ortografía: se escribe con c (necesito)' },
  nina: { fix: 'niña', reason: 'Ortografía: lleva ñ (niña)' },
  ninas: { fix: 'niñas', reason: 'Ortografía: lleva ñ (niñas)' },
  nino: { fix: 'niño', reason: 'Ortografía: lleva ñ (niño)' },
  ninos: { fix: 'niños', reason: 'Ortografía: lleva ñ (niños)' },
  nosion: { fix: 'noción', reason: 'Ortografía: se escribe con c y tilde (noción)' },
  obedeser: { fix: 'obedecer', reason: 'Ortografía: terminación -ecer con c' },
  ofrese: { fix: 'ofrece', reason: 'Ortografía: se escribe con c (ofrece)' },
  ofreser: { fix: 'ofrecer', reason: 'Ortografía: terminación -ecer con c' },
  orijen: { fix: 'origen', reason: 'Ortografía: se escribe con g (origen)' },
  oscureser: { fix: 'oscurecer', reason: 'Ortografía: terminación -ecer con c' },
  otono: { fix: 'otoño', reason: 'Ortografía: lleva ñ (otoño)' },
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
  pequena: { fix: 'pequeña', reason: 'Ortografía: lleva ñ (pequeña)' },
  pequenas: { fix: 'pequeñas', reason: 'Ortografía: lleva ñ (pequeñas)' },
  pequeno: { fix: 'pequeño', reason: 'Ortografía: lleva ñ (pequeño)' },
  pequenos: { fix: 'pequeños', reason: 'Ortografía: lleva ñ (pequeños)' },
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
  senor: { fix: 'señor', reason: 'Ortografía: lleva ñ (señor)' },
  senora: { fix: 'señora', reason: 'Ortografía: lleva ñ (señora)' },
  senores: { fix: 'señores', reason: 'Ortografía: lleva ñ (señores)' },
  senorita: { fix: 'señorita', reason: 'Ortografía: lleva ñ (señorita)' },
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
  suenos: { fix: 'sueños', reason: 'Ortografía: lleva ñ (sueños)' },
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

  alrededor_err: { fix: 'alrededor', reason: 'dummy' },
  alrrededor: { fix: 'alrededor', reason: 'Ortografía: tras l va una sola r (alrededor)' },
  aci: { fix: 'así', reason: 'Ortografía: se escribe con s y tilde (así)' },
  ahroa: { fix: 'ahora', reason: 'Error de tipeo evidente (ahora)' },
  almenos: { fix: 'al menos', reason: 'Ortografía: se escribe en dos palabras (al menos)' },
  alomejor: { fix: 'a lo mejor', reason: 'Ortografía: se escribe separado (a lo mejor)' },
  aohra: { fix: 'ahora', reason: 'Error de tipeo evidente (ahora)' },
  apartir: { fix: 'a partir', reason: 'Ortografía: se escribe separado (a partir)' },
  atraves: { fix: 'a través', reason: 'Ortografía: se escribe separado y con tilde (a través)' },
  através: { fix: 'a través', reason: 'Ortografía: se escribe separado (a través)' },
  atravez: { fix: 'a través', reason: 'Ortografía: se escribe separado, con s y tilde (a través)' },
  aunqe: { fix: 'aunque', reason: 'Error de tipeo evidente (aunque)' },
  aveces: { fix: 'a veces', reason: 'Ortografía: se escribe en dos palabras (a veces)' },
  commigo: { fix: 'conmigo', reason: 'Ortografía: se escribe conmigo (nm)' },
  comtigo: { fix: 'contigo', reason: 'Ortografía: se escribe contigo (nt)' },
  cuadno: { fix: 'cuando', reason: 'Error de tipeo evidente (cuando)' },
  cundo: { fix: 'cuando', reason: 'Error de tipeo evidente (cuando)' },
  deacuerdo: { fix: 'de acuerdo', reason: 'Ortografía: se escribe separado (de acuerdo)' },
  derepente: { fix: 'de repente', reason: 'Ortografía: se escribe en dos palabras (de repente)' },
  derrepente: { fix: 'de repente', reason: 'Ortografía: se escribe separado y con una r (de repente)' },
  despeus: { fix: 'después', reason: 'Error de tipeo evidente (después)' },
  despúes: { fix: 'después', reason: 'Tilde mal ubicada: va en la e (después)' },
  deverdad: { fix: 'de verdad', reason: 'Ortografía: se escribe separado (de verdad)' },
  encambio: { fix: 'en cambio', reason: 'Ortografía: se escribe separado (en cambio)' },
  encuanto: { fix: 'en cuanto', reason: 'Ortografía: se escribe en dos palabras (en cuanto)' },
  enfin: { fix: 'en fin', reason: 'Ortografía: se escribe separado (en fin)' },
  enmedio: { fix: 'en medio', reason: 'Ortografía: se escribe en dos palabras (en medio)' },
  enrredar: { fix: 'enredar', reason: 'Ortografía: tras n va una sola r (enredar)' },
  enrredo: { fix: 'enredo', reason: 'Ortografía: tras n va una sola r (enredo)' },
  enserio: { fix: 'en serio', reason: 'Ortografía: se escribe en dos palabras (en serio)' },
  enverdad: { fix: 'en verdad', reason: 'Ortografía: se escribe separado (en verdad)' },
  haci: { fix: 'así', reason: 'Ortografía: se escribe sin h, con s y tilde (así)' },
  hasi: { fix: 'así', reason: 'Ortografía: se escribe sin h y con tilde (así)' },
  nomas: { fix: 'no más', reason: 'Ortografía: se escribe separado y con tilde (no más)' },
  ocacion: { fix: 'ocasión', reason: 'Ortografía: se escribe con s y tilde (ocasión)' },
  ocación: { fix: 'ocasión', reason: 'Ortografía: se escribe con s (ocasión)' },
  osea: { fix: 'o sea', reason: 'Ortografía: se escribe separado (o sea)' },
  porcierto: { fix: 'por cierto', reason: 'Ortografía: se escribe separado (por cierto)' },
  porfavor: { fix: 'por favor', reason: 'Ortografía: se escribe separado (por favor)' },
  porsupuesto: { fix: 'por supuesto', reason: 'Ortografía: se escribe separado (por supuesto)' },
  poruqe: { fix: 'porque', reason: 'Error de tipeo evidente (porque)' },
  proque: { fix: 'porque', reason: 'Error de tipeo evidente (porque)' },
  qeu: { fix: 'que', reason: 'Error de tipeo evidente (que)' },
  sinembargo: { fix: 'sin embargo', reason: 'Ortografía: se escribe en dos palabras (sin embargo)' },
  sonrreir: { fix: 'sonreír', reason: 'Ortografía: tras n va una sola r y tilde (sonreír)' },
  sonrrie: { fix: 'sonríe', reason: 'Ortografía: tras n va una sola r y tilde (sonríe)' },
  sonrrisa: { fix: 'sonrisa', reason: 'Ortografía: tras n va una sola r (sonrisa)' },
  talvez: { fix: 'tal vez', reason: 'Ortografía: se escribe en dos palabras (tal vez)' },
  tambein: { fix: 'también', reason: 'Error de tipeo evidente (también)' },
  tamben: { fix: 'también', reason: 'Error de tipeo evidente (también)' },
  tambiéen: { fix: 'también', reason: 'Error de tipeo evidente (también)' },
};

delete UNAMBIGUOUS_SPELLING.alrededor_err;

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

const INTERROGATIVE_WORDS_MAP: Record<string, string> = {
  que: 'qué',
  como: 'cómo',
  cuando: 'cuándo',
  donde: 'dónde',
  adonde: 'adónde',
  quien: 'quién',
  quienes: 'quiénes',
  cual: 'cuál',
  cuales: 'cuáles',
  cuanto: 'cuánto',
  cuanta: 'cuánta',
  cuantos: 'cuántos',
  cuantas: 'cuántas',
};

const INDIRECT_QUESTION_TRIGGERS = new Set<string>([
  'se',
  'sé',
  'sabia',
  'sabía',
  'sabe',
  'sabes',
  'sabemos',
  'saben',
  'saber',
  'entiendo',
  'entiende',
  'entiendes',
  'entender',
  'comprendo',
  'comprende',
  'comprender',
  'dime',
  'decime',
  'contame',
  'cuentame',
  'cuéntame',
  'pregunto',
  'preguntó',
  'preguntaba',
  'preguntar',
  'averiguar',
  'explica',
  'explicar',
  'explicame',
  'explícame',
  'importa',
  'recuerdo',
  'olvide',
  'olvidé',
  'imagino',
  'imaginas',
]);

const ESTA_FOLLOWED_BY_SAFE = new Set<string>([
  'bien',
  'mal',
  'aquí',
  'aqui',
  'ahí',
  'ahi',
  'allí',
  'alli',
  'acá',
  'aca',
  'allá',
  'alla',
  'listo',
  'vivo',
  'muerto',
  'solo',
  'seguro',
  'lleno',
  'vacío',
  'vacio',
  'oscuro',
  'dormido',
  'despierto',
  'enamorado',
  'herido',
  'cansado',
  'enfermo',
  'loco',
  'cerca',
  'lejos',
  'dentro',
  'fuera',
  'afuera',
  'arriba',
  'abajo',
  'claro',
  'peor',
  'mejor',
  'pasando',
  'mirando',
  'esperando',
  'llorando',
  'mintiendo',
  'durmiendo',
  'pensando',
  'buscando',
  'hablando',
  'sucediendo',
  'ocurriendo',
  'haciendo',
  'diciendo',
]);

const PAST_PARTICIPLES_AFTER_HABER = new Set<string>([
  'hablado',
  'dicho',
  'hecho',
  'visto',
  'ido',
  'sido',
  'estado',
  'tenido',
  'podido',
  'querido',
  'sabido',
  'venido',
  'vuelto',
  'puesto',
  'escrito',
  'abierto',
  'roto',
  'muerto',
  'llamado',
  'mirado',
  'llegado',
  'pasado',
  'quedado',
  'dejado',
  'sentido',
  'pensado',
  'creido',
  'creído',
  'oido',
  'oído',
  'caido',
  'caído',
  'leido',
  'leído',
  'traido',
  'traído',
  'dado',
  'tomado',
  'amado',
  'odiado',
  'esperado',
  'buscado',
  'encontrado',
  'perdido',
  'ganado',
  'dormido',
  'corrido',
  'salido',
  'entrado',
  'subido',
  'bajado',
  'empezado',
  'comenzado',
  'terminado',
  'acabado',
  'cambiado',
  'tocado',
  'besado',
  'abrazado',
  'llorado',
  'reido',
  'reído',
  'sonreido',
  'sonreído',
  'gritado',
  'susurrado',
  'prometido',
  'mentido',
  'confesado',
  'decidido',
  'elegido',
  'olvidado',
  'recordado',
  'imaginado',
  'sonado',
  'soñado',
  'intentado',
  'logrado',
  'conseguido',
  'sufrido',
  'vivido',
  'nacido',
  'crecido',
  'desaparecido',
  'aparecido',
  'ocurrido',
  'sucedido',
  'rotos',
  'vueltos',
  'abiertos',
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

function getParagraphBounds(
  text: string,
): Array<{ index: number; start: number; end: number; content: string }> {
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

function findParagraphIndex(
  bounds: Array<{ index: number; start: number; end: number }>,
  offset: number,
): number {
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
  // Guion corto de diálogo al inicio de línea (antes de convertirse en —)
  if (text[i] === '-') {
    const lineStart = text.lastIndexOf('\n', i - 1) + 1;
    if (/^[ \t-]*$/.test(text.slice(lineStart, i + 1))) {
      return true;
    }
  }
  return false;
}

/**
 * Reglas morfológicas 100 % seguras de acentuación en español
 * (sufijos -ción/-sión, gerundios con enclíticos -ándo/-iéndo, y adverbios en -mente).
 */
function detectAlgorithmicAccent(rawWord: string, lower: string): { replacement: string; reason: string } | null {
  if (SAFE_WORD_ALLOWLIST.has(lower)) return null;

  // 1) Sustantivos agudos en -ción y -sión sin tilde
  if (lower.length >= 5 && lower.endsWith('cion')) {
    const fixed = `${lower.slice(0, -4)}ción`;
    return {
      replacement: preserveCase(rawWord, fixed),
      reason: `Falta tilde en la terminación «-ción» (${preserveCase(rawWord, fixed)})`,
    };
  }
  if (lower.length >= 5 && lower.endsWith('sion') && !lower.endsWith('ssion')) {
    const fixed = `${lower.slice(0, -4)}sión`;
    return {
      replacement: preserveCase(rawWord, fixed),
      reason: `Falta tilde en la terminación «-sión» (${preserveCase(rawWord, fixed)})`,
    };
  }

  // 2) Gerundios con pronombres enclíticos (-ándose, -iéndolo, -ándoselo, etc.)
  const gerundDouble = lower.match(
    /^([a-záéíóúüñ]+?)(ando|iendo)(me|te|se|nos|os)(lo|la|los|las)$/,
  );
  if (gerundDouble) {
    const [, stem, ending, p1, p2] = gerundDouble;
    const accentedEnding = ending === 'ando' ? 'ándo' : 'iéndo';
    const fixed = `${stem}${accentedEnding}${p1}${p2}`;
    return {
      replacement: preserveCase(rawWord, fixed),
      reason: `Falta tilde en el gerundio con pronombres (${preserveCase(rawWord, fixed)})`,
    };
  }
  const gerundSingle = lower.match(
    /^([a-záéíóúüñ]+?)(ando|iendo)(me|te|se|nos|os|lo|la|los|las|le|les)$/,
  );
  if (gerundSingle) {
    const [, stem, ending, p1] = gerundSingle;
    const accentedEnding = ending === 'ando' ? 'ándo' : 'iéndo';
    const fixed = `${stem}${accentedEnding}${p1}`;
    return {
      replacement: preserveCase(rawWord, fixed),
      reason: `Falta tilde en el gerundio con pronombre (${preserveCase(rawWord, fixed)})`,
    };
  }

  // 3) Adverbios en -mente cuyo adjetivo base lleva tilde inequívoca
  if (lower.length > 7 && lower.endsWith('mente')) {
    const base = lower.slice(0, -5);
    const accentedBase = UNAMBIGUOUS_ACCENTS[base];
    if (accentedBase) {
      const fixed = `${accentedBase}mente`;
      return {
        replacement: preserveCase(rawWord, fixed),
        reason: `Los adverbios en «-mente» conservan la tilde del adjetivo (${preserveCase(rawWord, fixed)})`,
      };
    }
  }

  return null;
}

/**
 * Regla ortográfica universal nb -> mb y np -> mp (y luego verificación de tilde).
 */
function detectMbMpOrthography(rawWord: string, lower: string): { replacement: string; reason: string } | null {
  if (SAFE_WORD_ALLOWLIST.has(lower)) return null;
  if (!/(?:nb|np)/.test(lower)) return null;
  // Evitar palabras compuestas extranjeras obvias
  if (lower.startsWith('non') && lower.length > 6) return null;
  const fixedBase = lower.replace(/n([bp])/g, 'm$1');
  if (fixedBase === lower) return null;
  const withAccent = UNAMBIGUOUS_ACCENTS[fixedBase] ?? detectAlgorithmicAccent(fixedBase, fixedBase)?.replacement ?? fixedBase;
  return {
    replacement: preserveCase(rawWord, withAccent),
    reason: `Ortografía: siempre se escribe m antes de b o p (${preserveCase(rawWord, withAccent)})`,
  };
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
  const invalidDoubles = [
    'bb',
    'dd',
    'ff',
    'gg',
    'hh',
    'jj',
    'kk',
    'mm',
    'pp',
    'qq',
    'ss',
    'tt',
    'vv',
    'ww',
    'xx',
    'yy',
    'zz',
  ];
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

interface TokenInfo {
  raw: string;
  lower: string;
  start: number;
  end: number;
}

function tokenizeWords(text: string): TokenInfo[] {
  const tokens: TokenInfo[] = [];
  const wordRegex = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g;
  let m: RegExpExecArray | null;
  while ((m = wordRegex.exec(text)) !== null) {
    tokens.push({
      raw: m[0],
      lower: m[0].toLowerCase(),
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  return tokens;
}

function isInsideQuestionOrExclamationClause(text: string, wordStart: number): {
  isQuestion: boolean;
  isExclamation: boolean;
  startsRightAfterOpener: boolean;
} {
  const lineStart = text.lastIndexOf('\n', wordStart - 1) + 1;
  const lineEndRaw = text.indexOf('\n', wordStart);
  const lineEnd = lineEndRaw === -1 ? text.length : lineEndRaw;

  let startsRightAfterOpener = false;
  let k = wordStart - 1;
  while (k >= lineStart && /[ \t"«“(\[—-]/.test(text[k])) {
    k -= 1;
  }
  if (k >= lineStart && (text[k] === '¿' || text[k] === '¡')) {
    startsRightAfterOpener = true;
  }

  let hasQOpen = false;
  let hasEOpen = false;
  for (let i = wordStart - 1; i >= lineStart; i -= 1) {
    const ch = text[i];
    if (ch === '¿') {
      hasQOpen = true;
      break;
    }
    if (ch === '¡') {
      hasEOpen = true;
      break;
    }
    if (ch === '.' || ch === '?' || ch === '!' || ch === '…' || ch === ';' || ch === '—') {
      break;
    }
  }

  let hasQClose = false;
  let hasEClose = false;
  for (let i = wordStart; i < lineEnd; i += 1) {
    const ch = text[i];
    if (ch === '?') {
      hasQClose = true;
      break;
    }
    if (ch === '!') {
      hasEClose = true;
      break;
    }
    if (ch === '.' || ch === '¿' || ch === '¡' || ch === '…' || ch === ';' || ch === '—') {
      break;
    }
  }

  return {
    isQuestion: hasQOpen || hasQClose,
    isExclamation: hasEOpen || hasEClose,
    startsRightAfterOpener,
  };
}

function detectContextualRule(
  text: string,
  tokens: TokenInfo[],
  idx: number,
  options?: { allowOpenClauseEnd?: boolean },
): { category: SpellSuggestionCategory; label: string; replacement: string; reason: string } | null {
  const allowOpenClauseEnd = options?.allowOpenClauseEnd ?? true;
  const tok = tokens[idx];
  const { raw, lower, start, end } = tok;
  const prevTok = idx > 0 ? tokens[idx - 1] : null;
  const nextTok = idx + 1 < tokens.length ? tokens[idx + 1] : null;
  const prev2Tok = idx > 1 ? tokens[idx - 2] : null;
  const next2Tok = idx + 2 < tokens.length ? tokens[idx + 2] : null;

  const betweenPrevAndCurr = prevTok ? text.slice(prevTok.end, start) : '';
  const betweenCurrAndNext = nextTok ? text.slice(end, nextTok.start) : text.slice(end);
  const charRightAfter = text[end] ?? '';
  const rightTail = text.slice(end, end + 6);
  const endsWithRealPunctOrNewline = /^[ \t]*(?:[.,;:!?—)\]\n])/.test(rightTail);
  const endsAtBufferEnd = charRightAfter === '' || /^[ \t]*$/.test(text.slice(end));
  const endsClauseOrPunct = endsWithRealPunctOrNewline || (allowOpenClauseEnd && endsAtBufferEnd);

  // 1) "el" -> "él"
  if (lower === 'el') {
    let isPronounEl = false;
    if (nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext)) {
      if (THIRD_PERSON_VERBS_AFTER_EL.has(nextTok.lower)) {
        isPronounEl = true;
      } else if (NEGATION_OR_ADVERB_BEFORE_VERB.has(nextTok.lower) && next2Tok) {
        const gap2 = text.slice(nextTok.end, next2Tok.start);
        if (!/[.,;:!?¿¡\n—]/.test(gap2) && THIRD_PERSON_VERBS_AFTER_EL.has(next2Tok.lower)) {
          isPronounEl = true;
        }
      }
    }
    if (
      !isPronounEl &&
      prevTok &&
      PREPOSITIONS_BEFORE_PRONOUN.has(prevTok.lower) &&
      !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) &&
      endsClauseOrPunct
    ) {
      isPronounEl = true;
    }
    if (isPronounEl) {
      return {
        category: 'tilde',
        label: 'Tilde diacrítica',
        replacement: preserveCase(raw, 'él'),
        reason: 'Aquí «él» funciona como pronombre personal y lleva tilde',
      };
    }
  }

  // 2) "mi" -> "mí"
  if (lower === 'mi') {
    if (
      prevTok &&
      PREPOSITIONS_BEFORE_PRONOUN.has(prevTok.lower) &&
      !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) &&
      endsClauseOrPunct
    ) {
      return {
        category: 'tilde',
        label: 'Tilde diacrítica',
        replacement: preserveCase(raw, 'mí'),
        reason: 'Después de preposición y sin sustantivo, «mí» es pronombre y lleva tilde',
      };
    }
  }

  // 3) "tu" -> "tú"
  if (lower === 'tu') {
    if (
      nextTok &&
      !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) &&
      SECOND_PERSON_VERBS.has(nextTok.lower)
    ) {
      return {
        category: 'tilde',
        label: 'Tilde diacrítica',
        replacement: preserveCase(raw, 'tú'),
        reason: 'Aquí «tú» es pronombre personal y lleva tilde',
      };
    }
  }

  // 4) "mas" -> "más"
  if (lower === 'mas') {
    const prevPhrase = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const nextPhrase = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    const isQuantifierMas =
      ['mucho', 'poco', 'nada', 'algo', 'aun', 'aún', 'todavia', 'todavía', 'cada'].includes(prevPhrase) ||
      ['que', 'de', 'tarde', 'temprano', 'lejos', 'cerca', 'fuerte', 'rápido', 'rapido', 'alto', 'bajo', 'grande', 'pequeño', 'oscuro', 'claro', 'frío', 'frio', 'allá', 'alla', 'acá', 'aca', 'o', 'bien'].includes(nextPhrase);
    if (isQuantifierMas) {
      return {
        category: 'tilde',
        label: 'Tilde diacrítica',
        replacement: preserveCase(raw, 'más'),
        reason: 'En comparaciones o adverbio de cantidad, «más» lleva tilde',
      };
    }
  }

  // 5) "esta" -> "está"
  if (lower === 'esta') {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    const prevForcesVerb = [
      'no',
      'ya',
      'él',
      'el',
      'ella',
      'eso',
      'esto',
      'aquello',
      'todo',
      'nada',
      'alguien',
      'nadie',
      'quien',
      'quién',
      'donde',
      'dónde',
      'como',
      'cómo',
      'aquí',
      'aqui',
      'ahí',
      'ahi',
      'allí',
      'alli',
      'acá',
      'aca',
      'allá',
      'alla',
      'todavía',
      'todavia',
      'aún',
      'aun',
    ].includes(prevClean);
    const nextForcesVerb = ESTA_FOLLOWED_BY_SAFE.has(nextClean);
    if (prevForcesVerb || nextForcesVerb) {
      return {
        category: 'tilde',
        label: 'Tilde',
        replacement: preserveCase(raw, 'está'),
        reason: 'Aquí «está» es verbo (del verbo estar) y lleva tilde',
      };
    }
  }

  // 6) "estas" -> "estás"
  if (lower === 'estas') {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    const clause = isInsideQuestionOrExclamationClause(text, start);
    const prevForcesVerb = ['tú', 'tu', 'vos', 'no', 'ya', 'cómo', 'como', 'dónde', 'donde', 'todavía', 'todavia', 'aún', 'aun'].includes(prevClean);
    const nextForcesVerb = ESTA_FOLLOWED_BY_SAFE.has(nextClean);
    const atEndOfQuestion = clause.isQuestion && /^[ \t]*[?!]+/.test(text.slice(end, end + 6));
    if (prevForcesVerb || nextForcesVerb || atEndOfQuestion) {
      return {
        category: 'tilde',
        label: 'Tilde',
        replacement: preserveCase(raw, 'estás'),
        reason: 'Aquí «estás» es verbo (del verbo estar) y lleva tilde',
      };
    }
  }

  // 7) "si" -> "sí"
  if (lower === 'si') {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    const isQueSiEnd = prevClean === 'que' && endsClauseOrPunct;
    const isReflexiveSi =
      ['por', 'para', 'entre', 'sobre', 'a', 'en'].includes(prevClean) &&
      (nextClean === 'mismo' || nextClean === 'misma' || nextClean === 'solo' || nextClean === 'sola' || (prevClean !== 'por' && prevClean !== 'a' && endsClauseOrPunct));
    const isDialogueAffirmation =
      /^(?:—|¡)?[ \t]*$/.test(text.slice(Math.max(0, text.lastIndexOf('\n', start - 1) + 1), start)) &&
      /^[ \t]*[,!.]/.test(text.slice(end, end + 4));
    if (isQueSiEnd || isReflexiveSi || isDialogueAffirmation) {
      return {
        category: 'tilde',
        label: 'Tilde diacrítica',
        replacement: preserveCase(raw, 'sí'),
        reason: 'Como afirmación o pronombre reflexivo, «sí» lleva tilde',
      };
    }
  }

  // 8) "se" -> "sé"
  if (lower === 'se') {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const prev2Clean = prev2Tok && prevTok && !/[.,;:!?¿¡\n—]/.test(text.slice(prev2Tok.end, prevTok.start)) ? prev2Tok.lower : '';
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    const next2Clean =
      nextTok && next2Tok && !/[.,;:!?¿¡\n—]/.test(text.slice(nextTok.end, next2Tok.start))
        ? next2Tok.lower
        : '';
    const isNoSe =
      prevClean === 'no' &&
      (endsClauseOrPunct ||
        nextClean in INTERROGATIVE_WORDS_MAP ||
        nextClean === 'si' ||
        (nextClean === 'por' && (next2Clean === 'que' || next2Clean === 'qué')));
    const isLoSe =
      (prevClean === 'lo' && (prev2Clean === 'no' || prev2Clean === 'ya' || prev2Clean === 'yo')) ||
      (prevClean === 'yo' && (nextClean === 'que' || nextClean in INTERROGATIVE_WORDS_MAP || endsClauseOrPunct)) ||
      (prevClean === 'solo' && nextClean === 'que');
    if (isNoSe || isLoSe) {
      return {
        category: 'tilde',
        label: 'Tilde diacrítica',
        replacement: preserveCase(raw, 'sé'),
        reason: 'Del verbo saber, «sé» lleva tilde diacrítica',
      };
    }
  }

  // 9) "aun" -> "aún" (cuando equivale a "todavía")
  if (lower === 'aun') {
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    if (['no', 'mas', 'más', 'menos', 'esta', 'está', 'estaba', 'tenia', 'tenía', 'queda', 'falta', 'así', 'asi'].includes(nextClean)) {
      return {
        category: 'tilde',
        label: 'Tilde diacrítica',
        replacement: preserveCase(raw, 'aún'),
        reason: 'Cuando equivale a «todavía», «aún» lleva tilde',
      };
    }
  }

  // 10) "hacia" -> "hacía"
  if (lower === 'hacia') {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    if (
      ['no', 'él', 'el', 'ella', 'lo', 'me', 'te', 'le', 'se', 'qué', 'que', 'quien', 'quién'].includes(prevClean) ||
      ['frío', 'frio', 'calor', 'falta', 'tiempo', 'años', 'días', 'dias', 'meses', 'horas', 'nada', 'todo'].includes(nextClean)
    ) {
      return {
        category: 'tilde',
        label: 'Tilde',
        replacement: preserveCase(raw, 'hacía'),
        reason: 'Del verbo hacer en pretérito imperfecto, «hacía» lleva tilde',
      };
    }
  }

  // 11) "sabia" -> "sabía"
  if (lower === 'sabia') {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    const prevIndicatesAdjective = [
      'una',
      'la',
      'esta',
      'esa',
      'aquella',
      'mi',
      'tu',
      'su',
      'muy',
      'tan',
      'más',
      'mas',
      'mujer',
      'persona',
      'anciana',
      'maestra',
      'dama',
      'reina',
      'chica',
      'joven',
      'hechicera',
      'consejera',
      'decisión',
      'decision',
      'elección',
      'eleccion',
      'respuesta',
      'idea',
      'frase',
      'palabra',
      'opinión',
      'opinion',
      'medida',
      'regla',
      'norma',
      'ley',
      'mente',
      'voz',
      'forma',
      'manera',
    ].includes(prevClean);
    if (
      !prevIndicatesAdjective &&
      (['no', 'yo', 'él', 'el', 'ella', 'lo', 'ya', 'nunca', 'tampoco', 'siempre'].includes(prevClean) ||
        nextClean === 'que' ||
        nextClean === 'si' ||
        nextClean in INTERROGATIVE_WORDS_MAP)
    ) {
      return {
        category: 'tilde',
        label: 'Tilde',
        replacement: preserveCase(raw, 'sabía'),
        reason: 'Del verbo saber en pretérito imperfecto, «sabía» lleva tilde',
      };
    }
  }

  // 12) "seria" -> "sería"
  if (lower === 'seria') {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    if (
      ['no', 'eso', 'esto', 'aquello', 'lo', 'él', 'el', 'ella', 'cual', 'cuál'].includes(prevClean) ||
      ['mejor', 'peor', 'posible', 'imposible', 'fácil', 'facil', 'difícil', 'dificil', 'capaz', 'un', 'una', 'el', 'la', 'lo', 'absurdo', 'injusto', 'terrible', 'horrible', 'genial'].includes(nextClean)
    ) {
      return {
        category: 'tilde',
        label: 'Tilde',
        replacement: preserveCase(raw, 'sería'),
        reason: 'Del verbo ser en condicional, «sería» lleva tilde',
      };
    }
  }

  // 13) "cayo" -> "cayó"
  if (lower === 'cayo') {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    if (['se', 'le', 'me', 'te', 'nos', 'él', 'el', 'ella', 'no', 'casi', 'finalmente'].includes(prevClean)) {
      return {
        category: 'tilde',
        label: 'Tilde',
        replacement: preserveCase(raw, 'cayó'),
        reason: 'Del verbo caer en pretérito, «cayó» lleva tilde',
      };
    }
  }

  // 14) Interrogativos y exclamativos (¿qué, ¿cómo, ¿dónde, ¿cuándo, ¿quién, ¿cuál, ¿cuánto, ¿por qué?)
  if (lower in INTERROGATIVE_WORDS_MAP) {
    const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
    const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';
    const clause = isInsideQuestionOrExclamationClause(text, start);

    // 14a) "por que" -> "por qué" dentro de pregunta o pregunta indirecta
    if (lower === 'que' && prevClean === 'por') {
      const prev2Clean = prev2Tok && prevTok && !/[.,;:!?¿¡\n—]/.test(text.slice(prev2Tok.end, prevTok.start)) ? prev2Tok.lower : '';
      if (clause.isQuestion || INDIRECT_QUESTION_TRIGGERS.has(prev2Clean)) {
        return {
          category: 'tilde',
          label: 'Tilde diacrítica',
          replacement: preserveCase(raw, 'qué'),
          reason: 'En preguntas directas o indirectas, «por qué» lleva tilde',
        };
      }
    }

    // 14b) Palabra interrogativa justo al inicio de ¿...?, ¡...! o cláusula con ?/!
    if (
      (clause.startsRightAfterOpener || ((clause.isQuestion || clause.isExclamation) && isAtSentenceStart(text, start))) &&
      !(lower === 'que' && nextClean === 'si')
    ) {
      // Evitar convertir "como" si la oración termina en "?" pero empieza con "Como te..."? No, "Como estás?" -> "¿Cómo estás?"
      // En "¡Que..." / "¿Que..." / "¿Como..." / "¿Donde..." / "¿Cuando..." / "¿Quien..." / "¿Cual..." siempre es interrogativo/exclamativo
      const accented = INTERROGATIVE_WORDS_MAP[lower];
      return {
        category: 'tilde',
        label: 'Tilde interrogativa',
        replacement: preserveCase(raw, accented),
        reason: `En preguntas o exclamaciones, «${preserveCase(raw, accented)}» lleva tilde`,
      };
    }

    // 14c) Preguntas indirectas ("no sé qué hacer", "no sabía cómo", "dime dónde")
    if (INDIRECT_QUESTION_TRIGGERS.has(prevClean)) {
      if (
        lower !== 'que' ||
        endsClauseOrPunct ||
        ['hacer', 'decir', 'pensar', 'ver', 'es', 'era', 'fue', 'será', 'sera', 'pasa', 'pasó', 'paso', 'ocurre', 'ocurrió', 'significa', 'quieres', 'quiere', 'tienes', 'tiene', 'hay', 'había', 'habia'].includes(nextClean)
      ) {
        const accented = INTERROGATIVE_WORDS_MAP[lower];
        return {
          category: 'tilde',
          label: 'Tilde interrogativa',
          replacement: preserveCase(raw, accented),
          reason: `En estilo indirecto interrogativo, «${preserveCase(raw, accented)}» lleva tilde`,
        };
      }
    }
  }

  // 15) Confusiones frecuentes de H / Y en contexto inequívoco
  const prevClean = prevTok && !/[.,;:!?¿¡\n—]/.test(betweenPrevAndCurr) ? prevTok.lower : '';
  const nextClean = nextTok && !/[.,;:!?¿¡\n—]/.test(betweenCurrAndNext) ? nextTok.lower : '';

  if (lower === 'echo' && ['he', 'has', 'ha', 'había', 'habia', 'habían', 'habian', 'habría', 'habria', 'haya', 'hubiera', 'hubiese', 'hemos', 'han', 'de'].includes(prevClean)) {
    return {
      category: 'ortografia',
      label: 'Ortografía',
      replacement: preserveCase(raw, 'hecho'),
      reason: 'Del verbo hacer / locución «de hecho», se escribe con h (hecho)',
    };
  }

  if (lower === 'a' && PAST_PARTICIPLES_AFTER_HABER.has(nextClean) && ['se', 'le', 'me', 'te', 'nos', 'lo', 'la', 'no', 'ya', 'nunca', 'siempre', 'él', 'el', 'ella', 'alguien', 'nadie', 'quién', 'quien', 'todo'].includes(prevClean)) {
    return {
      category: 'ortografia',
      label: 'Ortografía',
      replacement: preserveCase(raw, 'ha'),
      reason: 'Verbo auxiliar haber antes de participio lleva h (ha)',
    };
  }

  if (lower === 'as' && PAST_PARTICIPLES_AFTER_HABER.has(nextClean)) {
    return {
      category: 'ortografia',
      label: 'Ortografía',
      replacement: preserveCase(raw, 'has'),
      reason: 'Del verbo haber antes de participio lleva h (has)',
    };
  }

  if (lower === 'e' && PAST_PARTICIPLES_AFTER_HABER.has(nextClean) && ['yo', 'no', 'ya', 'te', 'me', 'le', 'se', 'lo', 'la', 'nunca', 'siempre', ''].includes(prevClean)) {
    return {
      category: 'ortografia',
      label: 'Ortografía',
      replacement: preserveCase(raw, 'he'),
      reason: 'Del verbo haber antes de participio lleva h (he)',
    };
  }

  if (lower === 'ay') {
    if (prevClean === 'no' || ['que', 'alguien', 'nadie', 'algo', 'nada', 'un', 'una', 'mucho', 'mucha', 'muchos', 'muchas'].includes(nextClean)) {
      return {
        category: 'ortografia',
        label: 'Ortografía',
        replacement: preserveCase(raw, 'hay'),
        reason: 'Del verbo haber se escribe «hay»',
      };
    }
    if (['por', 'desde', 'hasta', 'hacia', 'justo'].includes(prevClean)) {
      return {
        category: 'ortografia',
        label: 'Ortografía',
        replacement: preserveCase(raw, 'ahí'),
        reason: 'El adverbio de lugar se escribe «ahí»',
      };
    }
  }

  if (lower === 'haber' && ['si', 'que', 'qué', 'cómo', 'como', 'quién', 'quien', 'cuándo', 'cuando'].includes(nextClean) && !['va', 'puede', 'debe', 'suele', 'parece', 'sin', 'por', 'al', 'de'].includes(prevClean)) {
    return {
      category: 'ortografia',
      label: 'Ortografía',
      replacement: preserveCase(raw, 'a ver'),
      reason: 'Para expresar expectación o comprobación se escribe «a ver»',
    };
  }

  return null;
}

/**
 * Evalúa una palabra aislada (sin contexto) contra el diccionario inequívoco y reglas morfológicas,
 * respetando siempre glosario, nombres propios y palabras válidas/modismos.
 */
function evaluateStandaloneWordFix(
  text: string,
  rawWord: string,
  wordStart: number,
  protectedSet: Set<string>,
): { category: SpellSuggestionCategory; label: string; replacement: string; reason: string } | null {
  const lower = rawWord.toLowerCase();

  if (protectedSet.has(lower)) return null;
  if (SAFE_WORD_ALLOWLIST.has(lower)) return null;

  const startsUpper = rawWord[0] !== rawWord[0].toLowerCase() && rawWord[0] === rawWord[0].toUpperCase();
  const isAllCaps = rawWord.length > 1 && rawWord === rawWord.toUpperCase() && rawWord !== rawWord.toLowerCase();
  const atSentenceStart = isAtSentenceStart(text, wordStart);

  if (startsUpper && !isAllCaps && !atSentenceStart) return null;
  if (startsUpper && CAPITALIZED_NAME_GUARD.has(lower)) return null;

  const accentFix = UNAMBIGUOUS_ACCENTS[lower];
  if (accentFix && accentFix !== lower) {
    const fixed = preserveCase(rawWord, accentFix);
    return {
      category: 'tilde',
      label: 'Tilde',
      replacement: fixed,
      reason: `Falta tilde ortográfica en «${fixed}»`,
    };
  }

  const algAccent = detectAlgorithmicAccent(rawWord, lower);
  if (algAccent) {
    return {
      category: 'tilde',
      label: 'Tilde',
      replacement: algAccent.replacement,
      reason: algAccent.reason,
    };
  }

  const spellingEntry = UNAMBIGUOUS_SPELLING[lower];
  if (spellingEntry) {
    return {
      category: 'ortografia',
      label: 'Ortografía',
      replacement: preserveCase(rawWord, spellingEntry.fix),
      reason: spellingEntry.reason,
    };
  }

  const mbMpFix = detectMbMpOrthography(rawWord, lower);
  if (mbMpFix) {
    return {
      category: 'ortografia',
      label: 'Ortografía',
      replacement: mbMpFix.replacement,
      reason: mbMpFix.reason,
    };
  }

  if (!startsUpper) {
    const typoFix = detectTypoRepeatedLetters(rawWord, lower);
    if (typoFix) {
      return {
        category: 'ortografia',
        label: 'Error de tipeo',
        replacement: typoFix.replacement,
        reason: typoFix.reason,
      };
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
    if (/^\s*(\*{3,}|-{3,}|_{3,}|===\s*PAGINA\s*===)\s*$/i.test(line)) continue;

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

    const inlineDoubleDash = /(?<!-)--(?!-)/g;
    let dm: RegExpExecArray | null;
    while ((dm = inlineDoubleDash.exec(line)) !== null) {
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
    if (/^\s*(\*{3,}|-{3,}|_{3,}|===\s*PAGINA\s*===)\s*$/i.test(line)) continue;
    let i = 0;
    while (i < line.length) {
      const ch = line[i];
      if (ch === '?' || ch === '!') {
        const opener = ch === '?' ? '¿' : '¡';
        const otherOpener = ch === '?' ? '¡' : '¿';
        let closeEnd = i;
        while (closeEnd + 1 < line.length && (line[closeEnd + 1] === '?' || line[closeEnd + 1] === '!')) {
          closeEnd += 1;
        }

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
          let insertAt = j;
          while (insertAt < i && (line[insertAt] === ' ' || line[insertAt] === '\t')) {
            insertAt += 1;
          }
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
    if (/^\s*(\*{3,}|-{3,}|_{3,}|===\s*PAGINA\s*===)\s*$/i.test(line)) continue;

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

    const afterPunctRegex = /([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]*)([.!?])([ \t]+[¿¡"«“(\[]*)([a-záéíóúüñ])/g;
    let ap: RegExpExecArray | null;
    while ((ap = afterPunctRegex.exec(line)) !== null) {
      const prevWord = (ap[1] || '').toLowerCase();
      if (ap[2] === '.' && SPANISH_ABBREVIATIONS.has(prevWord)) continue;
      if (ap[2] === '.' && ap.index > 0 && line[ap.index + ap[1].length - 1] === '.') continue;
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
    if (/^(\*{3,}|-{3,}|_{3,}|===\s*PAGINA\s*===)$/i.test(trimmed)) continue;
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
  const tokens = tokenizeWords(text);

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const tok = tokens[idx];
    const { raw, lower, start, end } = tok;

    // 0. Ignorar token interno de salto de página manual (===PAGINA===)
    if (
      raw.toUpperCase() === 'PAGINA' &&
      text.slice(Math.max(0, start - 5), end + 5).replace(/\s+/g, '').toUpperCase().includes('===PAGINA===')
    ) {
      continue;
    }

    // 1. Si existe en el Glosario privado o personajes de la obra -> ignorar por completo
    if (protectedSet.has(lower)) continue;

    // 2. Respetar nombres propios (mayúscula en mitad de oración o nombre propio conocido al inicio)
    const startsUpper = raw[0] !== raw[0].toLowerCase() && raw[0] === raw[0].toUpperCase();
    const isAllCaps = raw.length > 1 && raw === raw.toUpperCase() && raw !== raw.toLowerCase();
    const atSentenceStart = isAtSentenceStart(text, start);

    if (startsUpper && !isAllCaps && !atSentenceStart) continue;
    if (startsUpper && CAPITALIZED_NAME_GUARD.has(lower)) continue;

    // 3. Reglas contextuales seguras (el/él, mi/mí, tu/tú, mas/más, esta/está, estas/estás,
    //    si/sí, se/sé, aun/aún, hacia/hacía, sabia/sabía, seria/sería, cayo/cayó,
    //    interrogativos ¿qué/cómo/dónde?, echo/hecho, a/ha, as/has, e/he, ay/hay/ahí, haber/a ver)
    const contextualFix = detectContextualRule(text, tokens, idx);
    if (contextualFix) {
      pushSuggestion(
        contextualFix.category,
        contextualFix.label,
        start,
        end,
        raw,
        contextualFix.replacement,
        contextualFix.reason,
      );
      continue;
    }

    // 4. Evaluación standalone (diccionario inequívoco, sufijos seguros, nb/np y typos repetidos)
    const standaloneFix = evaluateStandaloneWordFix(text, raw, start, protectedSet);
    if (standaloneFix) {
      pushSuggestion(
        standaloneFix.category,
        standaloneFix.label,
        start,
        end,
        raw,
        standaloneFix.replacement,
        standaloneFix.reason,
      );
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

    // Mismo span de 1 carácter: opener (¿/¡) + mayúscula (c -> ¿c y c -> C) => c -> ¿C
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

    // Corrección de 1 carácter (mayúscula, ¿/¡, o ¿C) solapada al inicio de palabra completa
    if (prev.start === item.start && prev.end === prev.start + 1 && item.end > item.start + 1) {
      if (item.category === 'tilde' || item.category === 'ortografia') {
        const isOpenerPlusCap = /^[¿¡][A-ZÁÉÍÓÚÜÑ]$/.test(prev.replacement);
        const isOpenerOnly = /^[¿¡]/.test(prev.replacement) && !isOpenerPlusCap;
        const isCapOnly = prev.categoryLabel === 'Mayúscula';

        if (isOpenerPlusCap) {
          const opener = prev.replacement[0];
          const capWord = item.replacement[0].toUpperCase() + item.replacement.slice(1);
          merged[merged.length - 1] = {
            ...item,
            id: `${item.category}_open_cap_${item.start}_${item.end}`,
            replacement: `${opener}${capWord}`,
            reason: `${item.reason}, «${opener}» de apertura y mayúscula inicial`,
          };
          continue;
        }
        if (isCapOnly) {
          const capWord = item.replacement[0].toUpperCase() + item.replacement.slice(1);
          merged[merged.length - 1] = {
            ...item,
            id: `${item.category}_cap_${item.start}_${item.end}`,
            replacement: capWord,
            reason: `${item.reason} y mayúscula inicial`,
          };
          continue;
        }
        if (isOpenerOnly) {
          const opener = prev.replacement[0];
          merged[merged.length - 1] = {
            ...item,
            id: `${item.category}_open_${item.start}_${item.end}`,
            replacement: `${opener}${item.replacement}`,
            reason: `${item.reason} y «${opener}» de apertura`,
          };
          continue;
        }
      }
    }

    // Mismo manejo cuando la palabra completa vino antes que el span de 1 carácter
    if (prev.start === item.start && item.end === item.start + 1 && prev.end > prev.start + 1) {
      if (prev.category === 'tilde' || prev.category === 'ortografia') {
        const isOpenerPlusCap = /^[¿¡][A-ZÁÉÍÓÚÜÑ]$/.test(item.replacement);
        const isOpenerOnly = /^[¿¡]/.test(item.replacement) && !isOpenerPlusCap;
        const isCapOnly = item.categoryLabel === 'Mayúscula';

        if (isOpenerPlusCap) {
          const opener = item.replacement[0];
          const capWord = prev.replacement[0].toUpperCase() + prev.replacement.slice(1);
          merged[merged.length - 1] = {
            ...prev,
            id: `${prev.category}_open_cap_${prev.start}_${prev.end}`,
            replacement: `${opener}${capWord}`,
            reason: `${prev.reason}, «${opener}» de apertura y mayúscula inicial`,
          };
          continue;
        }
        if (isCapOnly) {
          const capWord = prev.replacement[0].toUpperCase() + prev.replacement.slice(1);
          merged[merged.length - 1] = {
            ...prev,
            id: `${prev.category}_cap_${prev.start}_${prev.end}`,
            replacement: capWord,
            reason: `${prev.reason} y mayúscula inicial`,
          };
          continue;
        }
        if (isOpenerOnly) {
          const opener = item.replacement[0];
          merged[merged.length - 1] = {
            ...prev,
            id: `${prev.category}_open_${prev.start}_${prev.end}`,
            replacement: `${opener}${prev.replacement}`,
            reason: `${prev.reason} y «${opener}» de apertura`,
          };
          continue;
        }
      }
    }

    // Palabra completa + punto final al cerrar el párrafo
    if (prev.start < item.end && item.start < prev.end) {
      if (
        prev.reason === 'Falta punto final al cerrar el párrafo' &&
        (item.category === 'tilde' || item.category === 'ortografia')
      ) {
        merged[merged.length - 1] = {
          ...item,
          id: `${item.category}_dot_${item.start}_${item.end}`,
          replacement: `${item.replacement}.`,
          reason: `${item.reason} y punto final`,
        };
        continue;
      }
      if (
        item.reason === 'Falta punto final al cerrar el párrafo' &&
        (prev.category === 'tilde' || prev.category === 'ortografia')
      ) {
        merged[merged.length - 1] = {
          ...prev,
          id: `${prev.category}_dot_${prev.start}_${prev.end}`,
          replacement: `${prev.replacement}.`,
          reason: `${prev.reason} y punto final`,
        };
        continue;
      }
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
    if (s.end > prevStart) continue;
    if (result.slice(s.start, s.end) !== s.original) continue;
    result = result.slice(0, s.start) + s.replacement + result.slice(s.end);
    prevStart = s.start;
  }
  return result;
}

/**
 * Aplica sugerencias en múltiples pasadas de estabilización (hasta 4 ciclos) para que
 * correcciones encadenadas (por ejemplo: "- como estas?" -> "—Hola, ¿cómo estás?")
 * queden 100 % resueltas en un solo clic.
 */
export function applyAllSpellSuggestionsIteratively(
  text: string,
  options: AnalyzeSpanishOptions = {},
  predicate: (s: SpellSuggestion) => boolean = () => true,
): { text: string; totalApplied: number } {
  let current = text;
  let totalApplied = 0;

  for (let pass = 0; pass < 4; pass += 1) {
    const found = analyzeSpanishText(current, options).filter(predicate);
    if (found.length === 0) break;
    const next = applySpellSuggestionsBatch(current, found);
    if (next === current) break;
    totalApplied += found.length;
    current = next;
  }

  return { text: current, totalApplied };
}

/**
 * Corrección segura en tiempo real mientras se escribe (solo cuando el interruptor está activado).
 * Corrige palabras recién terminadas (tildes, diacríticos contextuales, ortografía evidente y
 * puntuación editorial clara) sin tocar palabras en curso, modismos, nombres propios ni el Glosario.
 */
export function applyLiveAutoPunctAndAccents(params: {
  prevText: string;
  nextText: string;
  cursorPos: number;
  protectedTerms?: string[];
}): { text: string; cursorPos: number; changed: boolean } {
  const { prevText, nextText, cursorPos, protectedTerms = [] } = params;

  if (nextText.length <= prevText.length || cursorPos <= 0 || cursorPos > nextText.length) {
    return { text: nextText, cursorPos, changed: false };
  }

  const typedChar = nextText[cursorPos - 1];
  if (!/[ .,;:!?)\n]/.test(typedChar)) {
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

  // 2) Espacio sobrante antes de signo de puntuación (ej. "hola ,") -> "hola,"
  if (/^[,.;:?!]$/.test(typedChar) && newCursor >= 2 && (updated[newCursor - 2] === ' ' || updated[newCursor - 2] === '\t')) {
    let spaceStart = newCursor - 2;
    while (spaceStart > 0 && (updated[spaceStart - 1] === ' ' || updated[spaceStart - 1] === '\t')) {
      spaceStart -= 1;
    }
    const lineStart = updated.lastIndexOf('\n', newCursor - 2) + 1;
    if (spaceStart > lineStart) {
      const removedLen = newCursor - 1 - spaceStart;
      updated = updated.slice(0, spaceStart) + updated.slice(newCursor - 1);
      newCursor -= removedLen;
      changed = true;
    }
  }

  // 3) Raya de diálogo literario al escribir "- " o "-- " al inicio de párrafo, o "--" inline
  if (typedChar === ' ') {
    const lineStart = updated.lastIndexOf('\n', newCursor - 1) + 1;
    const prefix = updated.slice(lineStart, newCursor);
    const dashMatch = prefix.match(/^([ \t]*)(--|-)[ ]$/);
    if (dashMatch) {
      const replaceStart = lineStart + dashMatch[1].length;
      const removed = newCursor - replaceStart - 1;
      updated = updated.slice(0, replaceStart) + '—' + updated.slice(newCursor);
      newCursor -= removed;
      changed = true;
    }
  }
  if (newCursor >= 3 && updated.slice(newCursor - 3, newCursor - 1) === '--') {
    const lineStart = updated.lastIndexOf('\n', newCursor - 3) + 1;
    if (newCursor - 3 > lineStart && updated[newCursor - 4] !== '-') {
      updated = updated.slice(0, newCursor - 3) + '—' + updated.slice(newCursor - 1);
      newCursor -= 1;
      changed = true;
    }
  }

  // 4) Corrección segura de la palabra recién cerrada antes del delimitador (tildes, contextuales y ortografía evidente)
  const protectedSet = buildProtectedTokenSet(protectedTerms);
  const beforeDelimiter = updated.slice(0, newCursor - 1);
  const wordMatch = beforeDelimiter.match(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)$/);
  if (wordMatch) {
    let rawWord = wordMatch[1];
    let wordStart = beforeDelimiter.length - rawWord.length;

    // 4a) Mayúscula inicial automática al terminar la primera palabra de un párrafo o tras . / ! / ?
    if (/^[a-záéíóúüñ]/.test(rawWord)) {
      const beforeWord = updated.slice(0, wordStart);
      const lineStart = updated.lastIndexOf('\n', wordStart - 1) + 1;
      const linePrefix = updated.slice(lineStart, wordStart);
      const isParagraphStart = /^[ \t]*(?:—|--|-)?[ \t]*[¿¡"«“(\[]*$/.test(linePrefix);
      const afterSentencePunct = beforeWord.match(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]*)([.!?])([ \t]+[¿¡"«“(\[]*)$/);
      let shouldCap = isParagraphStart;

      if (!shouldCap && afterSentencePunct) {
        const prevWord = (afterSentencePunct[1] || '').toLowerCase();
        const isEllipsis =
          afterSentencePunct[2] === '.' &&
          beforeWord.slice(0, afterSentencePunct.index! + afterSentencePunct[1].length).endsWith('.');
        if (!(afterSentencePunct[2] === '.' && SPANISH_ABBREVIATIONS.has(prevWord)) && !isEllipsis) {
          shouldCap = true;
        }
      }

      if (shouldCap) {
        const capWord = rawWord[0].toUpperCase() + rawWord.slice(1);
        updated = updated.slice(0, wordStart) + capWord + updated.slice(wordStart + rawWord.length);
        rawWord = capWord;
        changed = true;
      }
    }

    // 4b) Tilde / Ortografía / Regla contextual sobre la palabra completada
    const lower = rawWord.toLowerCase();
    const startsUpper = rawWord[0] !== rawWord[0].toLowerCase() && rawWord[0] === rawWord[0].toUpperCase();
    const isAllCaps = rawWord.length > 1 && rawWord === rawWord.toUpperCase() && rawWord !== rawWord.toLowerCase();
    const atSentenceStart = isAtSentenceStart(updated, wordStart);

    if (
      !protectedSet.has(lower) &&
      !(startsUpper && !isAllCaps && !atSentenceStart) &&
      !(startsUpper && CAPITALIZED_NAME_GUARD.has(lower))
    ) {
      // Comprobar regla contextual sobre los tokens hasta este punto
      const prefixUpToDelimiter = updated.slice(0, newCursor);
      const prefixTokens = tokenizeWords(prefixUpToDelimiter);
      const currTokenIdx = prefixTokens.findIndex(
        (t) => t.start === wordStart && t.end === wordStart + rawWord.length,
      );

      const allowOpenClauseEnd = typedChar !== ' ';
      let chosenReplacement: string | null = null;
      if (currTokenIdx >= 0) {
        const ctxFix = detectContextualRule(updated, prefixTokens, currTokenIdx, {
          allowOpenClauseEnd,
        });
        if (ctxFix) {
          chosenReplacement = ctxFix.replacement;
        }
      }

      if (!chosenReplacement) {
        const standalone = evaluateStandaloneWordFix(updated, rawWord, wordStart, protectedSet);
        if (standalone) {
          chosenReplacement = standalone.replacement;
        }
      }

      if (chosenReplacement && chosenReplacement !== rawWord) {
        const deltaLen = chosenReplacement.length - rawWord.length;
        updated =
          updated.slice(0, wordStart) +
          chosenReplacement +
          updated.slice(wordStart + rawWord.length);
        newCursor += deltaLen;
        changed = true;
      }

      // 4c) Si la palabra completada activa una tilde contextual en las 1-2 palabras anteriores
      //     (ej. "el dijo " -> "él dijo ", "a ido " -> "ha ido ", "no se por que " -> "no sé por qué ")
      for (let backOffset = 2; backOffset <= 3; backOffset += 1) {
        const tokensAfter = tokenizeWords(updated.slice(0, newCursor));
        const prevIdx = tokensAfter.length - backOffset;
        if (prevIdx >= 0) {
          const prevTok = tokensAfter[prevIdx];
          if (!protectedSet.has(prevTok.lower)) {
            const prevStartsUpper =
              prevTok.raw[0] !== prevTok.raw[0].toLowerCase() &&
              prevTok.raw[0] === prevTok.raw[0].toUpperCase();
            const prevAllCaps =
              prevTok.raw.length > 1 &&
              prevTok.raw === prevTok.raw.toUpperCase() &&
              prevTok.raw !== prevTok.raw.toLowerCase();
            const prevAtStart = isAtSentenceStart(updated, prevTok.start);
            if (
              !(prevStartsUpper && !prevAllCaps && !prevAtStart) &&
              !(prevStartsUpper && CAPITALIZED_NAME_GUARD.has(prevTok.lower))
            ) {
              const prevCtxFix = detectContextualRule(updated, tokensAfter, prevIdx, {
                allowOpenClauseEnd,
              });
              if (prevCtxFix && prevCtxFix.replacement !== prevTok.raw) {
                const deltaLen = prevCtxFix.replacement.length - prevTok.raw.length;
                updated =
                  updated.slice(0, prevTok.start) +
                  prevCtxFix.replacement +
                  updated.slice(prevTok.end);
                newCursor += deltaLen;
                changed = true;
              }
            }
          }
        }
      }
    }
  }

  // 5) Signo de apertura ¿ / ¡ cuando el autor escribe ? o ! al cerrar la oración,
  //    y re-evaluación de interrogativos dentro de la cláusula (ej. "como estas?" -> "¿Cómo estás?")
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

    let clauseStart = j;
    if (!hasOpener) {
      let insertAt = j;
      while (insertAt < newCursor - 1 && (updated[insertAt] === ' ' || updated[insertAt] === '\t')) {
        insertAt += 1;
      }
      if (insertAt < newCursor - 1 && /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(updated[insertAt])) {
        updated = updated.slice(0, insertAt) + opener + updated.slice(insertAt);
        newCursor += 1;
        clauseStart = insertAt;
        changed = true;
      }
    }

    // Revisar los tokens de la pregunta/exclamación (ej. "como estas?" -> "¿Cómo estás?", "por que?" -> "¿Por qué?")
    let clauseEnd = newCursor;
    const clauseTokens = tokenizeWords(updated.slice(0, clauseEnd)).filter(
      (t) => t.start >= clauseStart && t.end <= clauseEnd,
    );
    for (let ti = clauseTokens.length - 1; ti >= 0; ti -= 1) {
      const t = clauseTokens[ti];
      if (protectedSet.has(t.lower)) continue;
      const allTokens = tokenizeWords(updated.slice(0, clauseEnd));
      const globalIdx = allTokens.findIndex((at) => at.start === t.start && at.end === t.end);
      if (globalIdx < 0) continue;
      const ctxFix = detectContextualRule(updated, allTokens, globalIdx, {
        allowOpenClauseEnd: true,
      });
      if (ctxFix && ctxFix.replacement !== t.raw) {
        const deltaLen = ctxFix.replacement.length - t.raw.length;
        updated = updated.slice(0, t.start) + ctxFix.replacement + updated.slice(t.end);
        newCursor += deltaLen;
        clauseEnd += deltaLen;
        changed = true;
      }
    }
  }

  // 6) Punto final automático al presionar Enter al final de un párrafo narrativo (>= 2 palabras)
  if (typedChar === '\n') {
    const prevLineEnd = newCursor - 1;
    const prevLineStart = updated.lastIndexOf('\n', prevLineEnd - 1) + 1;
    const prevLine = updated.slice(prevLineStart, prevLineEnd);
    const trimmedRight = prevLine.replace(/[ \t]+$/, '');
    const trimmed = trimmedRight.trim();
    if (
      trimmed &&
      !/^(\*{3,}|-{3,}|_{3,}|===\s*PAGINA\s*===)$/i.test(trimmed) &&
      !/^(?:cap[ií]tulo|pr[oó]logo|ep[ií]logo|parte|acto|escena)\b/i.test(trimmed) &&
      trimmed.split(/\s+/).filter(Boolean).length >= 2 &&
      /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]$/.test(trimmedRight)
    ) {
      const insertPos = prevLineStart + trimmedRight.length;
      updated = updated.slice(0, insertPos) + '.' + updated.slice(insertPos);
      newCursor += 1;
      changed = true;
    }
  }

  return { text: updated, cursorPos: newCursor, changed };
}

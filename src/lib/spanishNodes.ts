import type { RawVocabEntry, SrsStateRecord } from '../types/vocab';
import {
  isSpanishCoreAnchor,
  normalizeSpanishEntry,
  SPANISH_LEVELS,
  type SpanishCefrLevel,
} from './spanishCorpus';

export const SPANISH_NODE_SIZE = 50;
export const ACTIVE_SPANISH_NODE_STORAGE_KEY = 'vocabarena_active_spanish_node_v1';

export interface SpanishThemeDefinition {
  key: string;
  titleEn: string;
  titleTr: string;
  descriptionEn: string;
  descriptionTr: string;
  domains: string[];
  enKeywords: string[];
  esKeywords: string[];
  preferredPos?: string[];
}

export interface SpanishThematicNode {
  id: string;
  order: number;
  levelOrder: number;
  cefrLevel: SpanishCefrLevel;
  themeKey: string;
  titleEn: string;
  titleTr: string;
  descriptionEn: string;
  descriptionTr: string;
  entries: RawVocabEntry[];
  senseIds: string[];
  sampleWords: Array<{
    word: string;
    article?: 'el' | 'la' | null;
    translation: string;
  }>;
}

const SPANISH_THEMES: SpanishThemeDefinition[] = [
  {
    key: 'essentials',
    titleEn: 'Greetings & Core Essentials',
    titleTr: 'Selamlaşma ve Temel İfadeler',
    descriptionEn: 'Everyday greetings, pronouns, numbers, and high-frequency survival essentials.',
    descriptionTr: 'Günlük selamlaşmalar, zamirler, sayılar ve temel iletişim ifadeleri.',
    domains: ['greetings', 'basics', 'numbers', 'pronouns', 'essentials', 'survival'],
    enKeywords: [
      'hello', 'hi', 'goodbye', 'bye', 'please', 'thank', 'sorry', 'yes', 'no', 'okay', 'ok',
      'welcome', 'excuse', 'name', 'number', 'zero', 'one', 'two', 'three', 'four', 'five',
      'six', 'seven', 'eight', 'nine', 'ten', 'twenty', 'hundred', 'thousand', 'first', 'second',
      'third', 'who', 'what', 'where', 'when', 'why', 'how', 'which', 'myself', 'yourself',
      'everything', 'nothing', 'something', 'someone', 'nobody', 'everyone', 'thing',
    ],
    esKeywords: [
      'hola', 'adiós', 'adios', 'gracias', 'por favor', 'perdón', 'perdon', 'sí', 'si', 'no',
      'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
      'yo', 'tú', 'tu', 'usted', 'él', 'ella', 'nosotros', 'ellos', 'quién', 'qué', 'dónde',
      'cuándo', 'cómo', 'nombre', 'cosa', 'todo', 'nada', 'algo',
    ],
    preferredPos: ['pronoun', 'interjection', 'determiner'],
  },
  {
    key: 'people_family',
    titleEn: 'People, Family & Relationships',
    titleTr: 'İnsanlar, Aile ve İlişkiler',
    descriptionEn: 'Family members, friends, social roles, and everyday human connections.',
    descriptionTr: 'Aile bireyleri, arkadaşlar, toplumsal roller ve insan ilişkileri.',
    domains: ['family', 'people', 'relationships', 'social'],
    enKeywords: [
      'person', 'people', 'man', 'woman', 'child', 'kid', 'boy', 'girl', 'baby', 'family',
      'mother', 'mom', 'father', 'dad', 'parent', 'son', 'daughter', 'brother', 'sister',
      'grandfather', 'grandmother', 'uncle', 'aunt', 'cousin', 'husband', 'wife', 'partner',
      'friend', 'neighbor', 'guest', 'couple', 'marriage', 'wedding', 'love', 'kiss', 'hug',
      'human', 'adult', 'youth', 'teenager', 'elder', 'gentleman', 'lady', 'sir', 'madam',
      'hero', 'stranger', 'companion', 'relative', 'generation', 'twin', 'orphan',
    ],
    esKeywords: [
      'persona', 'gente', 'hombre', 'mujer', 'niño', 'niña', 'familia', 'madre', 'padre',
      'hijo', 'hija', 'hermano', 'hermana', 'abuelo', 'abuela', 'amigo', 'amiga', 'esposo',
      'esposa', 'novio', 'novia', 'vecino', 'pareja', 'matrimonio', 'boda',
    ],
  },
  {
    key: 'food_dining',
    titleEn: 'Food, Drink & Dining',
    titleTr: 'Yiyecek, İçecek ve Yemek',
    descriptionEn: 'Meals, ingredients, beverages, cooking terms, and cafe vocabulary.',
    descriptionTr: 'Öğünler, malzemeler, içecekler, mutfak ve restoran sözcükleri.',
    domains: ['food', 'drink', 'cooking', 'dining', 'kitchen'],
    enKeywords: [
      'food', 'meal', 'eat', 'drink', 'water', 'bread', 'milk', 'coffee', 'tea', 'wine', 'beer',
      'juice', 'apple', 'orange', 'banana', 'fruit', 'vegetable', 'salad', 'soup', 'meat', 'beef',
      'pork', 'chicken', 'fish', 'egg', 'cheese', 'butter', 'rice', 'pasta', 'potato', 'tomato',
      'onion', 'garlic', 'salt', 'pepper', 'sugar', 'honey', 'cake', 'chocolate', 'ice cream',
      'breakfast', 'lunch', 'dinner', 'snack', 'restaurant', 'cafe', 'menu', 'waiter', 'cook',
      'kitchen', 'plate', 'cup', 'glass', 'bottle', 'fork', 'knife', 'spoon', 'hungry', 'thirsty',
      'taste', 'flavor', 'sweet', 'sour', 'bitter', 'spicy', 'delicious', 'bake', 'boil', 'fry',
      'recipe', 'ingredient', 'oil', 'flour', 'bean', 'corn', 'nut', 'grape', 'lemon', 'peach',
    ],
    esKeywords: [
      'comida', 'agua', 'pan', 'leche', 'café', 'té', 'vino', 'cerveza', 'jugo', 'zumo',
      'manzana', 'naranja', 'fruta', 'verdura', 'ensalada', 'sopa', 'carne', 'pollo', 'pescado',
      'huevo', 'queso', 'arroz', 'patata', 'papa', 'tomate', 'cebolla', 'sal', 'azúcar', 'pastel',
      'desayuno', 'almuerzo', 'cena', 'restaurante', 'cocina', 'plato', 'taza', 'vaso', 'botella',
      'cuchara', 'tenedor', 'cuchillo', 'hambre', 'sed', 'sabor', 'receta',
    ],
  },
  {
    key: 'home_daily',
    titleEn: 'Home, Objects & Daily Life',
    titleTr: 'Ev, Eşyalar ve Günlük Yaşam',
    descriptionEn: 'Rooms, furniture, clothing, tools, and everyday household objects.',
    descriptionTr: 'Odalar, mobilyalar, giysiler, aletler ve günlük ev eşyaları.',
    domains: ['home', 'house', 'objects', 'clothing', 'clothes', 'furniture', 'daily'],
    enKeywords: [
      'house', 'home', 'room', 'apartment', 'building', 'floor', 'wall', 'roof', 'ceiling',
      'door', 'window', 'stairs', 'table', 'chair', 'bed', 'sofa', 'desk', 'shelf', 'lamp',
      'light', 'mirror', 'clock', 'key', 'lock', 'bathroom', 'bedroom', 'garden', 'yard',
      'clothes', 'clothing', 'shirt', 'pants', 'trousers', 'dress', 'skirt', 'coat', 'jacket',
      'shoe', 'boot', 'hat', 'sock', 'glove', 'pocket', 'bag', 'suitcase', 'umbrella', 'glasses',
      'watch', 'ring', 'soap', 'towel', 'brush', 'comb', 'pillow', 'blanket', 'sheet', 'carpet',
      'curtain', 'box', 'basket', 'tool', 'hammer', 'rope', 'needle', 'thread', 'candle', 'clean',
      'wash', 'furniture', 'appliance', 'fridge', 'oven', 'stove', 'sink', 'shower', 'toilet',
    ],
    esKeywords: [
      'casa', 'hogar', 'cuarto', 'habitación', 'piso', 'pared', 'techo', 'puerta', 'ventana',
      'mesa', 'silla', 'cama', 'lámpara', 'espejo', 'llave', 'baño', 'jardín', 'ropa', 'camisa',
      'pantalón', 'vestido', 'abrigo', 'zapato', 'sombrero', 'bolsa', 'maleta', 'reloj', 'jabón',
      'toalla', 'almohada', 'caja', 'herramienta', 'mueble',
    ],
  },
  {
    key: 'time_weather',
    titleEn: 'Time, Calendar & Weather',
    titleTr: 'Zaman, Takvim ve Hava Durumu',
    descriptionEn: 'Days, months, seasons, schedules, climate, and weather conditions.',
    descriptionTr: 'Günler, aylar, mevsimler, saatler, iklim ve hava koşulları.',
    domains: ['time', 'weather', 'calendar', 'seasons'],
    enKeywords: [
      'time', 'day', 'night', 'morning', 'afternoon', 'evening', 'midnight', 'noon', 'today',
      'yesterday', 'tomorrow', 'week', 'weekend', 'month', 'year', 'century', 'decade', 'hour',
      'minute', 'second', 'moment', 'date', 'calendar', 'schedule', 'monday', 'tuesday',
      'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'january', 'february', 'march',
      'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
      'spring', 'summer', 'autumn', 'fall', 'winter', 'season', 'weather', 'climate', 'rain',
      'snow', 'wind', 'storm', 'cloud', 'fog', 'sunshine', 'sunny', 'cloudy', 'rainy', 'cold',
      'warm', 'hot', 'heat', 'freeze', 'frost', 'thunder', 'lightning', 'temperature', 'degree',
      'early', 'late', 'soon', 'always', 'never', 'often', 'sometimes', 'already', 'still', 'past',
      'future', 'present', 'duration', 'era', 'period', 'dawn', 'dusk', 'sunset', 'sunrise',
    ],
    esKeywords: [
      'tiempo', 'día', 'noche', 'mañana', 'tarde', 'hoy', 'ayer', 'semana', 'mes', 'año', 'hora',
      'minuto', 'segundo', 'fecha', 'primavera', 'verano', 'otoño', 'invierno', 'clima', 'lluvia',
      'nieve', 'viento', 'tormenta', 'nube', 'niebla', 'calor', 'frío', 'temperatura', 'siglo',
      'época', 'amanecer', 'atardecer',
    ],
  },
  {
    key: 'nature_animals',
    titleEn: 'Nature, Animals & Earth',
    titleTr: 'Doğa, Hayvanlar ve Çevre',
    descriptionEn: 'Animals, plants, landscapes, ecosystems, and natural elements.',
    descriptionTr: 'Hayvanlar, bitkiler, yeryüzü şekilleri ve doğal unsurlar.',
    domains: ['nature', 'animals', 'environment', 'geography', 'earth'],
    enKeywords: [
      'animal', 'dog', 'cat', 'bird', 'horse', 'cow', 'sheep', 'pig', 'goat', 'rabbit', 'mouse',
      'rat', 'lion', 'tiger', 'bear', 'wolf', 'fox', 'deer', 'monkey', 'elephant', 'snake',
      'frog', 'turtle', 'shark', 'whale', 'dolphin', 'insect', 'bee', 'ant', 'butterfly', 'spider',
      'eagle', 'owl', 'duck', 'wing', 'tail', 'feather', 'fur', 'paw', 'nest', 'zoo',
      'nature', 'earth', 'world', 'planet', 'sky', 'sun', 'moon', 'star', 'sea', 'ocean', 'river',
      'lake', 'pond', 'stream', 'waterfall', 'beach', 'coast', 'island', 'mountain', 'hill',
      'valley', 'volcano', 'cave', 'cliff', 'desert', 'forest', 'jungle', 'woods', 'field',
      'meadow', 'tree', 'branch', 'leaf', 'root', 'flower', 'rose', 'grass', 'plant', 'seed',
      'soil', 'mud', 'sand', 'stone', 'rock', 'mineral', 'fire', 'flame', 'smoke', 'air', 'ice',
      'wave', 'tide', 'environment', 'ecosystem', 'wildlife', 'landscape', 'horizon', 'wood',
    ],
    esKeywords: [
      'animal', 'perro', 'gato', 'pájaro', 'caballo', 'vaca', 'oveja', 'cerdo', 'lobo', 'oso',
      'león', 'serpiente', 'mariposa', 'abeja', 'águila', 'naturaleza', 'tierra', 'mundo', 'cielo',
      'sol', 'luna', 'estrella', 'mar', 'océano', 'río', 'lago', 'playa', 'isla', 'montaña',
      'valle', 'desierto', 'bosque', 'selva', 'árbol', 'hoja', 'flor', 'planta', 'semilla',
      'piedra', 'roca', 'arena', 'fuego', 'aire', 'hielo', 'ola', 'paisaje',
    ],
  },
  {
    key: 'travel_places',
    titleEn: 'City, Places & Travel',
    titleTr: 'Şehir, Yerler ve Seyahat',
    descriptionEn: 'Urban landmarks, transportation, directions, and travel essentials.',
    descriptionTr: 'Şehir mekanları, ulaşım, yönler ve seyahat sözcükleri.',
    domains: ['travel', 'places', 'city', 'transport', 'directions'],
    enKeywords: [
      'city', 'town', 'village', 'country', 'nation', 'capital', 'street', 'road', 'avenue',
      'highway', 'bridge', 'square', 'plaza', 'park', 'corner', 'neighborhood', 'district',
      'region', 'border', 'center', 'north', 'south', 'east', 'west', 'left', 'right', 'straight',
      'map', 'route', 'path', 'way', 'distance', 'place', 'location', 'address', 'area', 'zone',
      'travel', 'trip', 'journey', 'voyage', 'vacation', 'holiday', 'tour', 'tourist', 'hotel',
      'hostel', 'airport', 'station', 'port', 'harbor', 'ticket', 'passport', 'luggage', 'baggage',
      'car', 'bus', 'train', 'subway', 'metro', 'plane', 'airplane', 'flight', 'ship', 'boat',
      'bicycle', 'bike', 'motorcycle', 'taxi', 'truck', 'wheel', 'driver', 'passenger', 'traffic',
      'shop', 'store', 'market', 'supermarket', 'pharmacy', 'hospital', 'bank', 'church', 'castle',
      'palace', 'tower', 'museum', 'library', 'cinema', 'theater', 'stadium', 'factory', 'bridge',
      'arrive', 'depart', 'visit', 'explore', 'stay', 'foreign', 'abroad',
    ],
    esKeywords: [
      'ciudad', 'pueblo', 'país', 'calle', 'camino', 'carretera', 'puente', 'plaza', 'parque',
      'barrio', 'frontera', 'norte', 'sur', 'este', 'oeste', 'mapa', 'lugar', 'dirección', 'viaje',
      'vacaciones', 'turista', 'hotel', 'aeropuerto', 'estación', 'puerto', 'billete', 'boleto',
      'pasaporte', 'equipaje', 'coche', 'auto', 'carro', 'autobús', 'tren', 'avión', 'barco',
      'bicicleta', 'tienda', 'mercado', 'iglesia', 'castillo', 'museo', 'biblioteca',
    ],
  },
  {
    key: 'body_health',
    titleEn: 'Body, Health & Wellbeing',
    titleTr: 'Vücut, Sağlık ve Zindelik',
    descriptionEn: 'Human anatomy, medicine, wellness, fitness, and medical care.',
    descriptionTr: 'İnsan anatomisi, tıp, sağlık, zindelik ve bakım terimleri.',
    domains: ['body', 'health', 'medicine', 'medical', 'anatomy'],
    enKeywords: [
      'body', 'head', 'face', 'eye', 'ear', 'nose', 'mouth', 'lip', 'tooth', 'teeth', 'tongue',
      'neck', 'throat', 'shoulder', 'arm', 'elbow', 'wrist', 'hand', 'finger', 'thumb', 'nail',
      'chest', 'heart', 'lung', 'stomach', 'belly', 'back', 'waist', 'hip', 'leg', 'knee', 'ankle',
      'foot', 'feet', 'toe', 'skin', 'bone', 'muscle', 'blood', 'brain', 'nerve', 'hair', 'beard',
      'voice', 'breath', 'breathe', 'health', 'healthy', 'sick', 'ill', 'illness', 'disease',
      'fever', 'cough', 'pain', 'ache', 'hurt', 'wound', 'injury', 'scar', 'medicine', 'drug',
      'pill', 'vaccine', 'doctor', 'nurse', 'patient', 'clinic', 'surgery', 'therapy', 'cure',
      'heal', 'recover', 'sleep', 'dream', 'wake', 'tired', 'fatigue', 'rest', 'exercise', 'diet',
      'life', 'alive', 'birth', 'born', 'death', 'die', 'dead', 'age', 'grow', 'pregnant', 'blind',
      'deaf', 'sweat', 'tear', 'smile', 'cry', 'laugh',
    ],
    esKeywords: [
      'cuerpo', 'cabeza', 'cara', 'ojo', 'oreja', 'nariz', 'boca', 'diente', 'lengua', 'cuello',
      'hombro', 'brazo', 'mano', 'dedo', 'pecho', 'corazón', 'estómago', 'espalda', 'pierna',
      'rodilla', 'pie', 'piel', 'hueso', 'músculo', 'sangre', 'cerebro', 'pelo', 'cabello', 'voz',
      'salud', 'enfermo', 'enfermedad', 'fiebre', 'dolor', 'herida', 'medicina', 'médico',
      'enfermera', 'paciente', 'curar', 'dormir', 'sueño', 'vida', 'muerte', 'nacer', 'morir',
    ],
  },
  {
    key: 'work_study',
    titleEn: 'Work, Education & Money',
    titleTr: 'İş, Eğitim ve Ekonomi',
    descriptionEn: 'Careers, schools, business, finance, trade, and everyday work life.',
    descriptionTr: 'Meslekler, okul, iş dünyası, finans ve ekonomi sözcükleri.',
    domains: ['work', 'education', 'school', 'business', 'money', 'finance', 'economy'],
    enKeywords: [
      'work', 'job', 'career', 'profession', 'office', 'company', 'firm', 'business', 'enterprise',
      'boss', 'manager', 'director', 'worker', 'employee', 'colleague', 'staff', 'team', 'meeting',
      'project', 'task', 'duty', 'goal', 'plan', 'contract', 'salary', 'wage', 'income', 'profit',
      'loss', 'budget', 'cost', 'price', 'value', 'money', 'cash', 'coin', 'bill', 'credit',
      'debt', 'loan', 'tax', 'trade', 'commerce', 'market', 'economy', 'economic', 'industry',
      'product', 'service', 'client', 'customer', 'brand', 'sale', 'buy', 'sell', 'pay', 'spend',
      'save', 'invest', 'wealth', 'rich', 'poor', 'cheap', 'expensive', 'free', 'discount',
      'school', 'university', 'college', 'class', 'classroom', 'course', 'lesson', 'teacher',
      'professor', 'student', 'pupil', 'exam', 'test', 'grade', 'degree', 'diploma', 'homework',
      'study', 'learn', 'teach', 'educate', 'education', 'knowledge', 'book', 'notebook', 'page',
      'pen', 'pencil', 'paper', 'desk', 'research', 'scholar', 'academic', 'thesis', 'lecture',
    ],
    esKeywords: [
      'trabajo', 'empleo', 'oficina', 'empresa', 'negocio', 'jefe', 'trabajador', 'equipo',
      'reunión', 'proyecto', 'tarea', 'contrato', 'sueldo', 'salario', 'precio', 'valor', 'dinero',
      'moneda', 'cuenta', 'deuda', 'impuesto', 'comercio', 'economía', 'industria', 'producto',
      'servicio', 'cliente', 'venta', 'comprar', 'vender', 'pagar', 'escuela', 'colegio',
      'universidad', 'clase', 'curso', 'lección', 'profesor', 'maestro', 'estudiante', 'alumno',
      'examen', 'nota', 'título', 'estudiar', 'aprender', 'enseñar', 'libro', 'cuaderno', 'papel',
    ],
  },
  {
    key: 'actions_verbs',
    titleEn: 'Core Action Verbs',
    titleTr: 'Temel Eylem Fiilleri',
    descriptionEn: 'Essential Spanish verbs for motion, creation, daily routines, and change.',
    descriptionTr: 'Hareket, üretim, günlük eylemler ve değişim için temel İspanyolca fiiller.',
    domains: ['verb', 'verbs', 'actions', 'movement'],
    enKeywords: [
      'to be', 'to have', 'to do', 'to make', 'to go', 'to come', 'to see', 'to give', 'to take',
      'to put', 'to get', 'to find', 'to keep', 'to hold', 'to bring', 'to carry', 'to leave',
      'to stay', 'to move', 'to walk', 'to run', 'to jump', 'to climb', 'to fall', 'to rise',
      'to open', 'to close', 'to start', 'to begin', 'to finish', 'to end', 'to stop', 'to wait',
      'to continue', 'to follow', 'to lead', 'to help', 'to try', 'to use', 'to build', 'to create',
      'to break', 'to fix', 'to cut', 'to pull', 'to push', 'to throw', 'to catch', 'to hit',
      'to touch', 'to turn', 'to lift', 'to drop', 'to fill', 'to empty', 'to change', 'to become',
      'to seem', 'to appear', 'to happen', 'to exist', 'to live', 'to sit', 'to stand', 'to lie',
      'to wear', 'to send', 'to receive', 'to choose', 'to pick', 'to reach', 'to achieve',
      'to win', 'to lose', 'to fail', 'to succeed', 'to prepare', 'to arrange', 'to organize',
    ],
    esKeywords: [
      'ser', 'estar', 'tener', 'hacer', 'ir', 'venir', 'ver', 'dar', 'tomar', 'poner', 'salir',
      'llegar', 'pasar', 'quedar', 'llevar', 'traer', 'seguir', 'encontrar', 'buscar', 'dejar',
      'volver', 'empezar', 'comenzar', 'terminar', 'acabar', 'abrir', 'cerrar', 'caminar', 'correr',
      'subir', 'bajar', 'caer', 'levantar', 'mover', 'ayudar', 'usar', 'construir', 'crear',
      'romper', 'cortar', 'cambiar', 'lograr', 'ganar', 'perder', 'elegir', 'enviar', 'recibir',
    ],
    preferredPos: ['verb'],
  },
  {
    key: 'descriptions_feelings',
    titleEn: 'Feelings, Traits & Descriptions',
    titleTr: 'Duygular, Özellikler ve Nitelemeler',
    descriptionEn: 'Emotions, personality traits, colors, sizes, and descriptive adjectives.',
    descriptionTr: 'Duygular, kişilik özellikleri, renkler, boyutlar ve niteleme sıfatları.',
    domains: ['emotions', 'feelings', 'adjectives', 'colors', 'descriptions', 'traits'],
    enKeywords: [
      'happy', 'glad', 'joy', 'sad', 'angry', 'mad', 'fear', 'afraid', 'scared', 'anxious',
      'worried', 'calm', 'peaceful', 'excited', 'surprised', 'bored', 'proud', 'ashamed', 'guilty',
      'jealous', 'lonely', 'grateful', 'hope', 'hopeful', 'despair', 'mood', 'emotion', 'feeling',
      'passion', 'desire', 'hate', 'hatred', 'trust', 'doubt', 'courage', 'brave', 'shy', 'kind',
      'cruel', 'honest', 'loyal', 'wise', 'clever', 'smart', 'stupid', 'foolish', 'funny',
      'serious', 'polite', 'rude', 'generous', 'selfish', 'patient', 'lazy', 'active', 'strong',
      'weak', 'tall', 'short', 'big', 'large', 'huge', 'small', 'tiny', 'long', 'wide', 'narrow',
      'thick', 'thin', 'heavy', 'light', 'fast', 'quick', 'slow', 'hard', 'soft', 'rough', 'smooth',
      'sharp', 'dull', 'bright', 'dark', 'clean', 'dirty', 'dry', 'wet', 'full', 'empty', 'new',
      'old', 'young', 'ancient', 'modern', 'fresh', 'good', 'bad', 'great', 'terrible', 'beautiful',
      'pretty', 'ugly', 'nice', 'strange', 'weird', 'normal', 'common', 'rare', 'special', 'simple',
      'easy', 'difficult', 'hard', 'important', 'necessary', 'possible', 'impossible', 'true',
      'false', 'real', 'certain', 'clear', 'red', 'blue', 'green', 'yellow', 'white', 'black',
      'gray', 'grey', 'brown', 'pink', 'purple', 'golden', 'silver',
    ],
    esKeywords: [
      'feliz', 'alegre', 'triste', 'enojado', 'miedo', 'calma', 'orgullo', 'esperanza', 'emoción',
      'sentimiento', 'pasión', 'odio', 'confianza', 'duda', 'valiente', 'amable', 'honesto',
      'sabio', 'fuerte', 'débil', 'grande', 'pequeño', 'largo', 'corto', 'alto', 'bajo', 'nuevo',
      'viejo', 'joven', 'bueno', 'malo', 'hermoso', 'bonito', 'feo', 'fácil', 'difícil', 'rojo',
      'azul', 'verde', 'amarillo', 'blanco', 'negro', 'gris',
    ],
    preferredPos: ['adjective'],
  },
  {
    key: 'communication_mind',
    titleEn: 'Communication, Thought & Ideas',
    titleTr: 'İletişim, Düşünce ve Fikirler',
    descriptionEn: 'Speaking, reading, writing, memory, reasoning, and expressing opinions.',
    descriptionTr: 'Konuşma, okuma, yazma, hafıza, akıl yürütme ve fikir ifade etme.',
    domains: ['communication', 'language', 'mind', 'thought', 'speech'],
    enKeywords: [
      'say', 'tell', 'speak', 'talk', 'ask', 'answer', 'reply', 'explain', 'describe', 'discuss',
      'argue', 'debate', 'agree', 'disagree', 'promise', 'warn', 'advise', 'suggest', 'request',
      'invite', 'announce', 'report', 'whisper', 'shout', 'yell', 'call', 'listen', 'hear', 'read',
      'write', 'spell', 'translate', 'mean', 'meaning', 'word', 'phrase', 'sentence', 'letter',
      'message', 'note', 'speech', 'conversation', 'dialogue', 'story', 'tale', 'question',
      'language', 'tongue', 'accent', 'dialect', 'grammar', 'dictionary', 'vocabulary', 'voice',
      'think', 'thought', 'mind', 'idea', 'opinion', 'belief', 'believe', 'know', 'understand',
      'comprehend', 'realize', 'recognize', 'remember', 'memory', 'forget', 'imagine', 'imagination',
      'reason', 'logic', 'sense', 'decide', 'decision', 'doubt', 'wonder', 'consider', 'suppose',
      'assume', 'conclude', 'prove', 'proof', 'truth', 'lie', 'secret', 'fact', 'detail', 'example',
      'topic', 'subject', 'theme', 'concept', 'theory', 'focus', 'attention', 'awareness', 'clarify',
    ],
    esKeywords: [
      'decir', 'hablar', 'preguntar', 'responder', 'contestar', 'explicar', 'discutir', 'prometer',
      'escuchar', 'oír', 'leer', 'escribir', 'traducir', 'palabra', 'frase', 'oración', 'carta',
      'mensaje', 'conversación', 'historia', 'cuento', 'pregunta', 'idioma', 'lengua', 'pensar',
      'pensamiento', 'mente', 'idea', 'opinión', 'creer', 'saber', 'entender', 'comprender',
      'recordar', 'memoria', 'olvidar', 'imaginar', 'razón', 'decidir', 'decisión', 'verdad',
      'mentira', 'secreto', 'hecho', 'ejemplo', 'tema', 'concepto',
    ],
  },
  {
    key: 'society_law',
    titleEn: 'Society, Politics & Law',
    titleTr: 'Toplum, Siyaset ve Hukuk',
    descriptionEn: 'Government, citizenship, justice, rights, history, and public institutions.',
    descriptionTr: 'Yönetim, vatandaşlık, adalet, haklar, tarih ve kamu kurumları.',
    domains: ['society', 'politics', 'law', 'government', 'history', 'justice'],
    enKeywords: [
      'society', 'social', 'community', 'public', 'citizen', 'population', 'people', 'culture',
      'tradition', 'custom', 'religion', 'faith', 'god', 'church', 'moral', 'ethics', 'value',
      'government', 'state', 'republic', 'kingdom', 'empire', 'king', 'queen', 'president',
      'minister', 'leader', 'politician', 'politics', 'political', 'policy', 'party', 'election',
      'vote', 'democracy', 'freedom', 'liberty', 'right', 'rights', 'duty', 'power', 'authority',
      'control', 'rule', 'law', 'legal', 'illegal', 'court', 'judge', 'lawyer', 'trial', 'justice',
      'crime', 'criminal', 'police', 'prison', 'jail', 'punishment', 'guilt', 'innocent', 'witness',
      'war', 'peace', 'army', 'soldier', 'battle', 'weapon', 'attack', 'defend', 'defense',
      'victory', 'defeat', 'enemy', 'ally', 'treaty', 'revolution', 'protest', 'crisis', 'conflict',
      'violence', 'safety', 'security', 'danger', 'risk', 'protect', 'help', 'charity', 'welfare',
      'class', 'status', 'poverty', 'equality', 'reform', 'institution', 'constitution', 'senate',
    ],
    esKeywords: [
      'sociedad', 'comunidad', 'público', 'ciudadano', 'población', 'tradición', 'religión',
      'gobierno', 'estado', 'república', 'reino', 'rey', 'reina', 'presidente', 'ministro',
      'política', 'partido', 'elección', 'voto', 'democracia', 'libertad', 'derecho', 'poder',
      'autoridad', 'ley', 'tribunal', 'juez', 'abogado', 'juicio', 'justicia', 'crimen', 'delito',
      'policía', 'prisión', 'cárcel', 'guerra', 'paz', 'ejército', 'soldado', 'batalla', 'arma',
      'victoria', 'enemigo', 'revolución', 'crisis', 'conflicto', 'seguridad', 'peligro',
    ],
  },
  {
    key: 'culture_arts',
    titleEn: 'Culture, Arts & Media',
    titleTr: 'Kültür, Sanat ve Medya',
    descriptionEn: 'Music, literature, film, sports, journalism, and creative expression.',
    descriptionTr: 'Müzik, edebiyat, sinema, spor, medya ve yaratıcı sanatlar.',
    domains: ['culture', 'arts', 'art', 'music', 'sports', 'media', 'entertainment', 'leisure'],
    enKeywords: [
      'art', 'artist', 'paint', 'painting', 'picture', 'draw', 'drawing', 'photo', 'photograph',
      'camera', 'sculpture', 'design', 'style', 'beauty', 'music', 'song', 'sing', 'singer',
      'melody', 'rhythm', 'band', 'orchestra', 'concert', 'guitar', 'piano', 'drum', 'violin',
      'dance', 'dancer', 'film', 'movie', 'actor', 'actress', 'stage', 'show', 'performance',
      'comedy', 'drama', 'tragedy', 'novel', 'poem', 'poetry', 'poet', 'author', 'writer',
      'literature', 'chapter', 'character', 'plot', 'myth', 'legend', 'festival', 'celebration',
      'party', 'game', 'play', 'toy', 'sport', 'ball', 'team', 'match', 'race', 'goal', 'score',
      'champion', 'prize', 'award', 'trophy', 'swim', 'tennis', 'soccer', 'football', 'chess',
      'news', 'newspaper', 'magazine', 'article', 'journalist', 'press', 'radio', 'television',
      'tv', 'channel', 'broadcast', 'screen', 'video', 'advertise', 'audience', 'crowd', 'fan',
      'hobby', 'leisure', 'fun', 'entertainment',
    ],
    esKeywords: [
      'arte', 'artista', 'pintura', 'cuadro', 'dibujo', 'foto', 'fotografía', 'diseño', 'estilo',
      'música', 'canción', 'cantar', 'ritmo', 'concierto', 'guitarra', 'baile', 'bailar',
      'película', 'cine', 'teatro', 'actor', 'espectáculo', 'novela', 'poema', 'poesía', 'autor',
      'literatura', 'fiesta', 'juego', 'jugar', 'deporte', 'pelota', 'partido', 'campeón',
      'premio', 'noticias', 'periódico', 'revista', 'radio', 'televisión', 'pantalla', 'público',
    ],
  },
  {
    key: 'science_abstract',
    titleEn: 'Science, Tech & Abstract Ideas',
    titleTr: 'Bilim, Teknoloji ve Soyut Kavramlar',
    descriptionEn: 'Technology, science, systems, measurement, and advanced abstract vocabulary.',
    descriptionTr: 'Teknoloji, bilim, sistemler, ölçüm ve ileri düzey soyut kavramlar.',
    domains: ['science', 'technology', 'tech', 'abstract', 'math', 'philosophy'],
    enKeywords: [
      'science', 'scientific', 'scientist', 'physics', 'chemistry', 'biology', 'math',
      'mathematics', 'geometry', 'algebra', 'formula', 'equation', 'experiment', 'laboratory',
      'discover', 'discovery', 'invent', 'invention', 'technology', 'technical', 'machine',
      'engine', 'motor', 'device', 'tool', 'computer', 'software', 'program', 'code', 'data',
      'network', 'internet', 'web', 'digital', 'electronic', 'electric', 'electricity', 'energy',
      'power', 'battery', 'signal', 'wave', 'atom', 'cell', 'gene', 'molecule', 'gravity',
      'space', 'universe', 'galaxy', 'orbit', 'light', 'sound', 'speed', 'velocity', 'force',
      'mass', 'weight', 'volume', 'size', 'length', 'height', 'width', 'depth', 'measure',
      'scale', 'percent', 'average', 'rate', 'ratio', 'pattern', 'structure', 'system', 'process',
      'method', 'technique', 'model', 'function', 'factor', 'cause', 'effect', 'result',
      'consequence', 'origin', 'source', 'basis', 'principle', 'phenomenon', 'element', 'matter',
      'substance', 'material', 'metal', 'iron', 'steel', 'gold', 'silver', 'copper', 'glass',
      'plastic', 'paper', 'wood', 'cotton', 'silk', 'leather', 'rubber', 'gas', 'liquid', 'solid',
      'quality', 'quantity', 'degree', 'level', 'limit', 'range', 'balance', 'order', 'chaos',
      'chance', 'fate', 'destiny', 'purpose', 'progress', 'evolution', 'growth', 'development',
      'change', 'difference', 'similarity', 'relation', 'relationship', 'connection', 'link',
      'network', 'cycle', 'phase', 'stage', 'state', 'condition', 'situation', 'circumstance',
      'context', 'aspect', 'feature', 'characteristic', 'property', 'nature', 'essence',
      'existence', 'reality', 'illusion', 'symbol', 'sign', 'image', 'form', 'shape', 'figure',
      'line', 'point', 'circle', 'square', 'angle', 'edge', 'surface', 'center', 'margin',
      'challenge', 'problem', 'solution', 'issue', 'opportunity', 'advantage', 'benefit',
      'impact', 'influence', 'effect', 'effort', 'attempt', 'success', 'failure', 'mistake',
      'error', 'flaw', 'virtue', 'merit', 'worth', 'need', 'lack', 'excess', 'supply', 'demand',
    ],
    esKeywords: [
      'ciencia', 'científico', 'física', 'química', 'biología', 'matemáticas', 'experimento',
      'descubrimiento', 'tecnología', 'máquina', 'motor', 'computadora', 'ordenador', 'programa',
      'datos', 'red', 'energía', 'electricidad', 'átomo', 'célula', 'espacio', 'universo',
      'velocidad', 'fuerza', 'peso', 'medida', 'sistema', 'proceso', 'método', 'modelo', 'función',
      'causa', 'efecto', 'resultado', 'origen', 'principio', 'fenómeno', 'elemento', 'materia',
      'material', 'metal', 'hierro', 'oro', 'plata', 'vidrio', 'calidad', 'cantidad', 'nivel',
      'límite', 'equilibrio', 'orden', 'progreso', 'desarrollo', 'diferencia', 'relación',
      'situación', 'contexto', 'realidad', 'símbolo', 'forma', 'figura', 'desafío', 'problema',
      'solución', 'oportunidad', 'ventaja', 'impacto', 'influencia', 'esfuerzo', 'éxito', 'error',
    ],
  },
  {
    key: 'connectors_grammar',
    titleEn: 'Connectors, Adverbs & Discourse',
    titleTr: 'Bağlaçlar, Zarflar ve Söylem',
    descriptionEn: 'Linking words, prepositions, adverbs, and expressions that structure fluent speech.',
    descriptionTr: 'Akıcı konuşmayı kuran bağlaçlar, edatlar, zarflar ve kalıp ifadeler.',
    domains: ['adverb', 'preposition', 'conjunction', 'phrase', 'discourse', 'grammar'],
    enKeywords: [
      'however', 'therefore', 'although', 'though', 'because', 'since', 'while', 'whereas',
      'unless', 'until', 'despite', 'besides', 'moreover', 'furthermore', 'nevertheless',
      'meanwhile', 'instead', 'otherwise', 'indeed', 'actually', 'really', 'truly', 'certainly',
      'probably', 'perhaps', 'maybe', 'almost', 'nearly', 'quite', 'rather', 'very', 'too',
      'enough', 'only', 'just', 'even', 'also', 'already', 'yet', 'again', 'back', 'away',
      'here', 'there', 'everywhere', 'somewhere', 'nowhere', 'inside', 'outside', 'above',
      'below', 'under', 'over', 'between', 'among', 'through', 'across', 'along', 'around',
      'behind', 'beside', 'beyond', 'toward', 'towards', 'against', 'without', 'within', 'about',
      'during', 'before', 'after', 'about', 'according', 'finally', 'suddenly', 'slowly', 'quickly',
      'easily', 'simply', 'clearly', 'directly', 'especially', 'particularly', 'generally',
      'usually', 'normally', 'naturally', 'completely', 'entirely', 'totally', 'partly', 'barely',
    ],
    esKeywords: [
      'pero', 'sino', 'aunque', 'porque', 'pues', 'mientras', 'sin embargo', 'además', 'entonces',
      'luego', 'así', 'también', 'tampoco', 'solo', 'sólo', 'muy', 'mucho', 'poco', 'más', 'menos',
      'casi', 'quizá', 'quizás', 'tal vez', 'aquí', 'allí', 'ahí', 'cerca', 'lejos', 'dentro',
      'fuera', 'arriba', 'abajo', 'sobre', 'bajo', 'entre', 'hacia', 'hasta', 'desde', 'durante',
      'según', 'contra', 'mediante', 'tras', 'antes', 'después', 'finalmente', 'pronto',
    ],
    preferredPos: ['adverb', 'preposition', 'conjunction', 'phrase'],
  },
];

const THEME_BY_KEY = new Map<string, SpanishThemeDefinition>(
  SPANISH_THEMES.map((theme) => [theme.key, theme]),
);

const ROMAN_NUMERALS = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
];

function formatPartSuffix(partIndex: number): string {
  return ROMAN_NUMERALS[partIndex - 1] ?? String(partIndex);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[().,;!?¿¡"']/g, ' ')
    .split(/[\s/,-]+/)
    .filter(Boolean);
}

export function classifySpanishTheme(entry: RawVocabEntry): string {
  const domain = (entry.semantic_domain ?? '').trim().toLowerCase();
  const esWord = entry.canonical_word.trim().toLowerCase();
  const enText = entry.translation_text.trim().toLowerCase();
  const enTokens = new Set(tokenize(enText));
  const esTokens = new Set(tokenize(esWord));

  // 1. Direct semantic_domain match (except generic 'lexicon' / 'general')
  if (domain && domain !== 'lexicon' && domain !== 'general') {
    for (const theme of SPANISH_THEMES) {
      if (theme.domains.includes(domain)) {
        return theme.key;
      }
    }
  }

  // 2. Score keyword matches across curated thematic domains
  let bestKey: string | null = null;
  let bestScore = 0;

  for (const theme of SPANISH_THEMES) {
    let score = 0;

    for (const kw of theme.esKeywords) {
      if (esWord === kw) {
        score += 5;
      } else if (kw.length >= 4 && esTokens.has(kw)) {
        score += 3;
      }
    }

    for (const kw of theme.enKeywords) {
      if (enText === kw || enText === `to ${kw}`) {
        score += 4;
      } else if (kw.includes(' ')) {
        if (enText.includes(kw)) score += 3;
      } else if (enTokens.has(kw)) {
        score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestKey = theme.key;
    }
  }

  if (bestKey && bestScore >= 2) {
    return bestKey;
  }

  // 3. Part-of-speech thematic fallback so every single word lands in a coherent thematic node
  switch (entry.part_of_speech) {
    case 'verb':
      return 'actions_verbs';
    case 'adjective':
      return 'descriptions_feelings';
    case 'adverb':
    case 'preposition':
    case 'conjunction':
    case 'phrase':
      return 'connectors_grammar';
    case 'pronoun':
    case 'interjection':
    case 'determiner':
      return 'essentials';
    default:
      // Nouns without a concrete keyword match default by CEFR level so early levels stay concrete
      if (entry.cefr_level === 'A1' || entry.cefr_level === 'A2') {
        return 'home_daily';
      }
      if (entry.cefr_level === 'B1') {
        return 'society_law';
      }
      return 'science_abstract';
  }
}

function sortEntriesWithinTheme(entries: RawVocabEntry[], level: SpanishCefrLevel): RawVocabEntry[] {
  return [...entries].sort((a, b) => {
    if (level === 'A1') {
      const aAnchor = isSpanishCoreAnchor(a.canonical_word) ? 0 : 1;
      const bAnchor = isSpanishCoreAnchor(b.canonical_word) ? 0 : 1;
      if (aAnchor !== bAnchor) return aAnchor - bAnchor;
    }
    const ra = a.frequency_rank ?? Number.MAX_SAFE_INTEGER;
    const rb = b.frequency_rank ?? Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return a.canonical_word.localeCompare(b.canonical_word, 'es');
  });
}

function buildSampleWords(entries: RawVocabEntry[]) {
  return entries.slice(0, 6).map((e) => ({
    word: e.canonical_word,
    article: e.article ?? null,
    translation: e.translation_text,
  }));
}

/**
 * Partitions all Spanish vocabulary entries into ordered, named 50-word thematic nodes
 * grouped by CEFR level (A1 through C2) with zero word loss.
 */
export function buildSpanishThematicNodes(
  rawSpanishEntries: RawVocabEntry[],
  nodeSize: number = SPANISH_NODE_SIZE,
): SpanishThematicNode[] {
  const normalizedEntries = rawSpanishEntries
    .filter((e) => e.language === 'es' && e.target_language === 'en')
    .map(normalizeSpanishEntry);

  const allNodes: SpanishThematicNode[] = [];
  let globalOrder = 1;

  for (const level of SPANISH_LEVELS) {
    const levelEntries = normalizedEntries.filter((e) => e.cefr_level === level);
    if (levelEntries.length === 0) continue;

    // Group entries into ordered thematic buckets
    const buckets = new Map<string, RawVocabEntry[]>();
    for (const theme of SPANISH_THEMES) {
      buckets.set(theme.key, []);
    }

    for (const entry of levelEntries) {
      const themeKey = classifySpanishTheme(entry);
      const list = buckets.get(themeKey) ?? [];
      list.push(entry);
      buckets.set(themeKey, list);
    }

    // Track per-level full theme chunks and leftover entries (< nodeSize)
    interface DraftNode {
      primaryThemeKey: string;
      secondaryThemeKey?: string;
      entries: RawVocabEntry[];
    }

    const levelDrafts: DraftNode[] = [];
    const remainderPool: Array<{ themeKey: string; entry: RawVocabEntry }> = [];

    for (const theme of SPANISH_THEMES) {
      const sorted = sortEntriesWithinTheme(buckets.get(theme.key) ?? [], level);
      if (sorted.length === 0) continue;

      const fullChunkCount = Math.floor(sorted.length / nodeSize);
      for (let c = 0; c < fullChunkCount; c++) {
        levelDrafts.push({
          primaryThemeKey: theme.key,
          entries: sorted.slice(c * nodeSize, (c + 1) * nodeSize),
        });
      }

      const leftover = sorted.slice(fullChunkCount * nodeSize);
      for (const item of leftover) {
        remainderPool.push({ themeKey: theme.key, entry: item });
      }
    }

    // Pack thematic remainders in pedagogical order into clean 50-word nodes
    for (let i = 0; i < remainderPool.length; i += nodeSize) {
      const slice = remainderPool.slice(i, i + nodeSize);
      const counts = new Map<string, number>();
      for (const item of slice) {
        counts.set(item.themeKey, (counts.get(item.themeKey) ?? 0) + 1);
      }
      const rankedThemes = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
      const primaryThemeKey = rankedThemes[0]?.[0] ?? 'essentials';
      const secondary =
        rankedThemes[1] && rankedThemes[1][1] >= Math.max(8, Math.floor(slice.length * 0.22))
          ? rankedThemes[1][0]
          : undefined;

      levelDrafts.push({
        primaryThemeKey,
        secondaryThemeKey: secondary,
        entries: slice.map((s) => s.entry),
      });
    }

    // Order drafts by primary theme's pedagogical position so the level flows smoothly
    const themeRankIndex = new Map<string, number>(
      SPANISH_THEMES.map((t, idx) => [t.key, idx]),
    );
    levelDrafts.sort((a, b) => {
      const ia = themeRankIndex.get(a.primaryThemeKey) ?? 99;
      const ib = themeRankIndex.get(b.primaryThemeKey) ?? 99;
      return ia - ib;
    });

    // Count how many nodes share the same base title within this CEFR level so multi-part nodes get I / II / III
    const baseTitleTotals = new Map<string, number>();
    const draftBaseNames = levelDrafts.map((draft) => {
      const primary = THEME_BY_KEY.get(draft.primaryThemeKey) ?? SPANISH_THEMES[0];
      const secondary = draft.secondaryThemeKey
        ? THEME_BY_KEY.get(draft.secondaryThemeKey)
        : undefined;

      const baseEn = secondary
        ? `${primary.titleEn.split('&')[0].trim()} & ${secondary.titleEn.split('&')[0].trim()}`
        : primary.titleEn;
      const baseTr = secondary
        ? `${primary.titleTr.split(' ve ')[0].trim()} ve ${secondary.titleTr.split(' ve ')[0].trim()}`
        : primary.titleTr;

      const countKey = `${draft.primaryThemeKey}:${draft.secondaryThemeKey ?? ''}`;
      baseTitleTotals.set(countKey, (baseTitleTotals.get(countKey) ?? 0) + 1);
      return { countKey, primary, secondary, baseEn, baseTr };
    });

    const seenCountKey = new Map<string, number>();
    let levelOrder = 1;

    levelDrafts.forEach((draft, idx) => {
      const meta = draftBaseNames[idx];
      const totalForTitle = baseTitleTotals.get(meta.countKey) ?? 1;
      const partIdx = (seenCountKey.get(meta.countKey) ?? 0) + 1;
      seenCountKey.set(meta.countKey, partIdx);

      const suffix = totalForTitle > 1 ? ` ${formatPartSuffix(partIdx)}` : '';
      const titleEn = `${meta.baseEn}${suffix}`;
      const titleTr = `${meta.baseTr}${suffix}`;

      const senseIds = draft.entries.map(
        (e) => e.id ?? `${e.language}-${e.canonical_word}-${e.part_of_speech}-${e.sense_index ?? 1}`,
      );

      allNodes.push({
        id: `es-node-${level.toLowerCase()}-${String(levelOrder).padStart(2, '0')}-${draft.primaryThemeKey}`,
        order: globalOrder,
        levelOrder,
        cefrLevel: level,
        themeKey: draft.primaryThemeKey,
        titleEn,
        titleTr,
        descriptionEn: meta.primary.descriptionEn,
        descriptionTr: meta.primary.descriptionTr,
        entries: draft.entries,
        senseIds,
        sampleWords: buildSampleWords(draft.entries),
      });

      globalOrder++;
      levelOrder++;
    });
  }

  return allNodes;
}

export function getNodeProgress(
  node: SpanishThematicNode,
  srsMap: Record<string, SrsStateRecord>,
): { studied: number; mastered: number; total: number; percent: number } {
  const total = node.senseIds.length;
  let studied = 0;
  let mastered = 0;

  for (const id of node.senseIds) {
    const fwd = srsMap[`es-en:${id}`];
    const rev = srsMap[`en-es:${id}`];
    const reps = Math.max(fwd?.reps ?? 0, rev?.reps ?? 0);
    const stability = Math.max(fwd?.stability ?? 0, rev?.stability ?? 0);
    if (reps > 0) studied++;
    if (reps >= 2 || stability >= 7) mastered++;
  }

  const percent = total > 0 ? Math.min(100, Math.round((studied / total) * 100)) : 0;
  return { studied, mastered, total, percent };
}

export function loadSavedActiveSpanishNodeId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SPANISH_NODE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveSpanishNodeId(nodeId: string): void {
  try {
    localStorage.setItem(ACTIVE_SPANISH_NODE_STORAGE_KEY, nodeId);
  } catch {
    // Graceful storage fallback
  }
}

export function resolveActiveSpanishNode(
  nodes: SpanishThematicNode[],
  preferredNodeId: string | null,
  srsMap: Record<string, SrsStateRecord>,
): SpanishThematicNode | null {
  if (nodes.length === 0) return null;
  if (preferredNodeId) {
    const exact = nodes.find((n) => n.id === preferredNodeId);
    if (exact) return exact;
  }
  const firstIncomplete = nodes.find((n) => {
    const prog = getNodeProgress(n, srsMap);
    return prog.studied < prog.total;
  });
  return firstIncomplete ?? nodes[0];
}

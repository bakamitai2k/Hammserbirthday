// ============ Story, friends & visual-novel script (pure data + helpers) ============
// 10 cozy in-game days: morning / noon / evening scenes, choices with consequences,
// daily story tasks, friendship with Хрюник and the meadow gang, strawberry house choice.

import { addItem, addCoins } from './save.js';
import { clamp } from './util.js';

export const STORY_DAYS = 10;

export const FRIENDS = {
  hammy:    { name: 'Хэмми',   ico: '🐹', color: '#ffe1bd', sub: 'хомячок' },
  hryunik:  { name: 'Хрюник',  ico: '🐷', color: '#ffd3df', sub: 'добрый поросёнок' },
  misha:    { name: 'Миша',    ico: '🐻', color: '#ffe6b0', sub: 'медвежонок-сладкоежка' },
  tisha:    { name: 'Тиша',    ico: '🫏', color: '#ddd6f6', sub: 'ослик-мечтатель' },
  pryg:     { name: 'Прыг',    ico: '🐰', color: '#d6f0dc', sub: 'крольчонок-огородник' },
  romashka: { name: 'Ромашка', ico: '🦉', color: '#f4e2c6', sub: 'совушка-умница' },
  ulya:     { name: 'Уля',     ico: '🐿️', color: '#ffdcc4', sub: 'белочка-художница' },
  player:   { name: 'Ты',      ico: '🌷', color: '#ffe2ec', sub: '' },
  narrator: { name: '',        ico: '✨', color: '#fff4e2', sub: '' },
};

// line helper: [who, text]
const L = (who, text) => ({ who, text });

// scene: { id, title, lines, choices? }
const S = (id, title, lines, choices = null) => ({ id, title, lines, choices });

export const CHAPTERS = [
  // ---------------- Day 1 ----------------
  {
    day: 1, id: 'new-home', title: 'Новый дом', ico: '🏡',
    met: ['hryunik'],
    morning: S('d1-morning', 'Утро в новом домике', [
      L('narrator', 'Тёплое солнышко заглядывает в окошко. На полянке пахнет клубникой и свежими цветами.'),
      L('hammy', 'Ой… Доброе утро! Я Хэмми. Кажется, это мой новый дом? 🐹'),
      L('hammy', 'Тут и коврик, и садик, и пруд с мостиком! А это ты, да? Как здорово, что мы познакомились!'),
      L('narrator', 'За дверью раздаётся топот маленьких копытец и весёлое похрюкивание.'),
      L('hryunik', 'Хрю-хрю! Привет-привет! Я Хрюник! Я живу вон за той берёзкой и принёс тебе корзинку!'),
      L('hryunik', 'Тут печенье, немножко клубнички… и открытка. Я сам рисовал! Правда, на ней получился какой-то кружочек.'),
      L('hammy', 'Хрюник! Спасибо огромное! Ты самый добрый поросёнок на свете!'),
    ]),
    evening: S('d1-evening', 'Тёплый вечер', [
      L('narrator', 'Вечером полянка становится золотистой. В окнах домика загорается мягкий свет.'),
      L('hryunik', 'А знаешь, тут все друг друга знают. Вон там живёт Миша — он очень любит мёд. И Тиша с ним.'),
      L('hammy', 'А почему Тиша такой задумчивый?'),
      L('hryunik', 'Он просто мечтатель. Ему бы звёздочку с неба… или хотя бы фонарик поярче.'),
      L('hammy', 'Тогда давай устроим всем настоящий праздник! С пирогом, фонариками и свечками!'),
      L('hryunik', 'Хрю! Вот это я понимаю! Я в деле! Только сначала немножко поспим, ладно?'),
    ]),
    task: { kind: 'feed', item: null, need: 1, text: 'Угости Хэмми чем-нибудь вкусным', ico: '🍓', reward: 14 },
    reward: { coins: 15, items: [['seed_carrot', 1]] },
  },
  // ---------------- Day 2 ----------------
  {
    day: 2, id: 'garden', title: 'Огородные хлопоты', ico: '🌱',
    met: ['pryg'],
    morning: S('d2-morning', 'Кто-то грызёт морковку', [
      L('narrator', 'С самого утра у грядок кто-то деловито пыхтит.'),
      L('pryg', 'Осторожно-осторожно! Я Прыг! Прыг-скок! У тебя тут лучший садик на всей полянке!'),
      L('pryg', 'Смотри: посадишь семечко — оно растёт по дням. А если поливать, вырастет быстрее! Ну, на пару денёчков.'),
      L('hammy', 'А если дождик пойдёт?'),
      L('pryg', 'Тогда все грядки сами напьются! Удобно же! Только не забывай собирать урожай, он же созревает.'),
      L('hryunik', 'Я тоже помогать пришёл! Я… э-э-э… буду следить, чтобы всё было вкусно! Хрю!'),
    ], [
      { id: 'a', text: 'Посадить вместе с Прыгом (получить семена клубники)', reply: [
        L('pryg', 'Вот и отлично! Держи ещё семечек, у меня лишние!'),
        L('hryunik', 'Ура! Будет клубника! Я так и знал, что ты согласишься!'),
      ], effect: { items: [['seed_strawberry', 2]], love: 3 } },
      { id: 'b', text: 'Сначала просто полюбоваться садиком', reply: [
        L('pryg', 'И это правильно! Хороший садовод сначала любуется, потом копает!'),
        L('hammy', 'Какой уютный у нас садик…'),
      ], effect: { mood: 6, coins: 8 } },
    ]),
    evening: S('d2-evening', 'Разговор у грядок', [
      L('hryunik', 'Хэмми, а ты знаешь, что клубника — это почти мёд, только красный и с листиками?'),
      L('hammy', 'Хрюник, ты уверен?'),
      L('hryunik', 'Ну-у… Миша говорит, что всё вкусное — почти мёд. А я ему верю, он же медведь!'),
      L('pryg', 'Завтра, когда соберёшь первый урожай, я покажу тебе свою гордость — самую ровную морковку на свете!'),
    ]),
    task: { kind: 'harvest', item: null, need: 1, text: 'Собери первый урожай в садике', ico: '🧺', reward: 16 },
    reward: { coins: 18, items: [['seed_sunflower', 1]] },
  },
  // ---------------- Day 3 ----------------
  {
    day: 3, id: 'honey', title: 'Мёд и пироги', ico: '🍯',
    met: ['misha'],
    noon: S('d3-noon', 'Медвежонок и горшочек', [
      L('narrator', 'На полянке появляется большой мягкий медвежонок. В лапах у него почти пустой горшочек.'),
      L('misha', 'Здравствуйте… Я Миша. Я шёл к себе, шёл… и кажется, немного заблудился. И мёд закончился.'),
      L('hryunik', 'Миша! Это же ты! Хрю-хрю! Я тебе рассказывал про Хэмми!'),
      L('misha', 'А, тот самый хомячок с чудесным садиком! Очень приятно. У тебя нет чего-нибудь сладенького?'),
      L('hammy', 'Есть клубничка и печенье! А давай испечём медовый пирог вместе?'),
      L('misha', 'Пирог… Это же почти мёд, только большой и тёплый! Я согласен!'),
    ]),
    evening: S('d3-evening', 'Запах пирога', [
      L('hammy', 'Смотри, какой пирог получился! Румяный, как солнышко!'),
      L('misha', 'Он пахнет, как детство… и как мёд. Спасибо, друзья! Вы самые лучшие.'),
      L('hryunik', 'Я только чуть-чуть попробовал краешек. Ну, полкраешка. Ладно, я попробовал полпирога, но честно — для проверки!'),
    ]),
    task: { kind: 'cook', item: null, need: 1, text: 'Приготовь что-нибудь вкусное на кухне', ico: '🍳', reward: 20 },
    reward: { coins: 20, items: [['cookie', 2], ['cookie', 1]] },
  },
  // ---------------- Day 4 ----------------
  {
    day: 4, id: 'quiet-stars', title: 'Тихие звёзды', ico: '✨',
    met: ['tisha'],
    morning: S('d4-morning', 'Ослик у пруда', [
      L('narrator', 'У мостика грустно вздыхает серый ослик. Он смотрит куда-то вдаль.'),
      L('tisha', 'Здравствуй… Я Тиша. Наверное, я пришёл слишком рано. Или слишком поздно. Я всегда как-то не вовремя.'),
      L('hammy', 'Тиша, ты пришёл как раз вовремя! Мы как раз хотим сделать полянку красивой.'),
      L('tisha', 'Правда?.. А знаешь, я люблю звёзды. Они далеко, но всё равно светят всем одинаково.'),
      L('tisha', 'Если бы у нас на полянке было много фонариков, они были бы как маленькие звёздочки. Только совсем рядом.'),
      L('hammy', 'Значит, зажжём фонарики! И сфотографируем всё на память!'),
    ], [
      { id: 'a', text: '«Тиша, ты наш звёздный ослик!»', reply: [
        L('tisha', 'Ох… спасибо. Кажется, я впервые за долгое время улыбнулся.'),
      ], effect: { love: 5, flag: { tishaFriend: true } } },
      { id: 'b', text: 'Молча присесть рядом и посмотреть на облака', reply: [
        L('tisha', 'Ты умеешь молчать красиво. Это редкий талант.'),
        L('narrator', 'Вы долго смотрели, как облака плывут над прудом. На душе стало тихо и тепло.'),
      ], effect: { mood: 8, love: 3 } },
    ]),
    evening: S('d4-evening', 'Фонарики и фото', [
      L('tisha', 'Посмотри… когда садится солнце, фонарики правда похожи на звёзды.'),
      L('hammy', 'Давай я тебя сфотографирую! Будешь на нашей первой фотографии!'),
      L('tisha', 'Ой… Только я, наверное, получился грустным.'),
      L('hammy', 'Ты получился задумчивым. Это совсем другое дело!'),
      L('hryunik', 'Хрю-хрю! А можно я тоже в кадр? Встану с краешка и буду улыбаться во весь пятачок!'),
      L('hammy', 'Конечно! Всем друзьям хватит места на нашей первой фотографии!'),
    ]),
    task: { kind: 'photo', item: null, need: 1, text: 'Сделай фото на память (кнопка 📸)', ico: '📸', reward: 20 },
    reward: { coins: 22, items: [['seed_starberry', 1]] },
  },
  // ---------------- Day 5 ----------------
  {
    day: 5, id: 'owl-riddles', title: 'Загадки Ромашки', ico: '🦉',
    met: ['romashka'],
    noon: S('d5-noon', 'Совушка на ветке', [
      L('narrator', 'На ветке дерева сидит кругленькая совушка и листает книжку.'),
      L('romashka', 'Угу! Кто это у нас такой пушистый? Хэмми, верно? Я Ромашка. Люблю книжки и загадки.'),
      L('romashka', 'Раз уж ты пришёл, вот тебе загадка: «Сидит девица в темнице, а коса на улице». Что это?'),
    ], [
      { id: 'carrot', text: 'Морковка! 🥕', reply: [
        L('romashka', 'Угу! Правильно! Ай да молодец! Держи звёздочку за смекалку.'),
      ], effect: { items: [['starberry', 1]], love: 4 } },
      { id: 'cucumber', text: 'Огурец? 🥒', reply: [
        L('romashka', 'Угу-угу… Не угадал, но за старание — вот тебе ягодка.'),
        L('hammy', 'Ой, спасибо! В следующий раз обязательно угадаю!'),
      ], effect: { items: [['berry', 2]], mood: 4 } },
      { id: 'think', text: 'Давай подумаем вместе', reply: [
        L('romashka', 'Вместе — это всегда интереснее! Хвостик на улице, сама в земле… Морковка!'),
        L('narrator', 'Вы вместе посмеялись и дочитали книжку до конца.'),
      ], effect: { mood: 6, love: 3 } },
    ]),
    evening: S('d5-evening', 'Сказка на ночь', [
      L('romashka', 'Хочешь секрет? В каждом саду живёт маленькое чудо. Его надо только заметить.'),
      L('hammy', 'А в нашем саду оно есть?'),
      L('romashka', 'Угу. Оно в семечке, которое ты полил. В фонарике, который ты зажёг. И в дружбе, которую вы все вместе вырастили.'),
      L('hryunik', 'Хрю-хрю! А расскажи ещё сказку — про поросёнка, который очень любит клубничку и своих друзей!'),
      L('romashka', 'Угу! Про поросёнка, хомячка и их большую-пребольшую дружбу. Слушай…'),
      L('narrator', 'Совушка открыла книжку, и под тёплым светом фонариков сказка потекла дальше.'),
    ]),
    task: { kind: 'gather', item: null, need: 2, text: 'Собери 2 дара полянки на острове (ягодки, клевер, грибочки)', ico: '🫐', reward: 22 },
    reward: { coins: 24, items: [['mushroom', 2], ['berry', 2]] },
  },
  // ---------------- Day 6 ----------------
  {
    day: 6, id: 'pond', title: 'Рыбалка на пруду', ico: '🎣',
    met: ['hryunik'],
    morning: S('d6-morning', 'Поплавок и мостик', [
      L('narrator', 'На мостике уже сидит Хрюник с самодельной удочкой. Он очень серьёзен.'),
      L('hryunik', 'Тс-с-с! Рыба слышит! Я тут… это… ловлю рыбку для праздничного стола.'),
      L('hryunik', 'У меня есть верная примета: если поплавок нырнул — тяни! Только не раньше и не позже.'),
      L('hammy', 'Можно я попробую?'),
      L('hryunik', 'Конечно! Смотри, какая водичка голубая. Кажется, там плавает что-то золотое…'),
    ], [
      { id: 'a', text: 'Сначала помочь Хрюнику с червячком', reply: [
        L('hryunik', 'Хрю-хрю! Спасибо! Теперь у нас точно клюнет!'),
      ], effect: { love: 4 } },
      { id: 'b', text: 'Тихонько занять местечко рядом', reply: [
        L('narrator', 'Вы сидите рядком на мостике. Пруд тихо поблёскивает на солнце.'),
      ], effect: { mood: 5 } },
    ]),
    evening: S('d6-evening', 'Улов и планы', [
      L('hryunik', 'Хрю! Кажется, я понял: рыбалка — это когда сидишь и никуда не торопишься.'),
      L('hammy', 'А ещё это когда рядом друг.'),
      L('hryunik', 'Хэмми… А давай завтра устроим что-нибудь особенное? Я тут кое-что придумал…'),
    ]),
    task: { kind: 'fish', item: null, need: 1, text: 'Поймай рыбку на пруду (меню 🎣 Рыбалка)', ico: '🐟', reward: 24 },
    reward: { coins: 26, items: [['fish', 1]] },
  },
  // ---------------- Day 7 ----------------
  {
    day: 7, id: 'strawberry-house', title: 'Клубничный домик', ico: '🍓',
    met: ['hryunik', 'tisha'],
    morning: S('d7-morning', 'Сюрприз Хрюника', [
      L('narrator', 'Хрюник стоит у домика, загадочно улыбаясь. За спиной у него что-то большое и розовое.'),
      L('hryunik', 'Хрю-хрю! Смотри, что мы с друзьями сделали! Настоящий клубничный домик! С окошком, листиками и весь в ягодках!'),
      L('hammy', 'Ого! Он как клубничка!'),
      L('hryunik', 'Мы подумали: вдруг ты захочешь переехать? Или пусть стоит рядом как домик для гостей. Выбирай сам(а)!'),
      L('narrator', 'Все друзья выглядывают из-за деревьев и ждут твоего решения.'),
    ], [
      { id: 'strawberry', text: 'Переехать в клубничный домик! 🍓', reply: [
        L('hryunik', 'Хрю-хрю! Ура! Я так и знал! Теперь у нас самый сладкий домик на полянке!'),
        L('narrator', 'Клубничный домик занял своё место. В окошке зажёгся уютный свет. (Поменять домик можно в меню «🏡 Домик».)'),
        L('hammy', 'Люблю клубнику и люблю тебя, Хрюник!'),
      ], effect: { house: 'strawberry', love: 6, mood: 8 } },
      { id: 'classic', text: 'Оставить любимый классический домик и взять 60 монеток', reply: [
        L('hryunik', 'Понимаю! Классика — это классика! А клубничный домик мы поставим рядом, пусть будет гостевым!'),
        L('narrator', 'Хрюник торжественно вручил мешочек с монетками. (Клубничный домик можно купить в магазине за 80 🪙.)'),
      ], effect: { coins: 60, love: 4, flag: { classicLover: true } } },
    ]),
    evening: S('d7-evening', 'Новоселье', [
      L('narrator', 'Вечером у домика собираются все друзья. Даже Тиша пришёл с цветами.'),
      L('tisha', 'Я подумал, что на новоселье так принято. Надеюсь, я не слишком рано…'),
      L('hammy', 'Тиша, ты пришёл в самый раз! Проходи, мы тебе все рады!'),
    ]),
    task: { kind: 'decor', item: null, need: 1, text: 'Укрась полянку (меню 🎀 Украсить)', ico: '🏮', reward: 26 },
    reward: { coins: 28, items: [['seed_strawberry', 2]] },
  },
  // ---------------- Day 8 ----------------
  {
    day: 8, id: 'paint-meadow', title: 'Уля и краски', ico: '🎨',
    met: ['ulya'],
    morning: S('d8-morning', 'Белочка с кисточкой', [
      L('narrator', 'На полянку высыпалась целая туча разноцветных листиков. В центре стоит рыжая белочка с кисточкой.'),
      L('ulya', 'Привет! Я Уля! Рисую всё, что вижу. А вижу я… вдохновение!'),
      L('ulya', 'Хочу нарисовать ваш праздник! Только подскажи, какими красками лучше?'),
    ], [
      { id: 'pink', text: 'Нежно-розовыми и мятными 🌸', reply: [
        L('ulya', 'Идеально! Получится как зефирка на закате!'),
      ], effect: { flag: { meadowPalette: 'pink' }, mood: 5 } },
      { id: 'sun', text: 'Солнечно-жёлтыми и лавандовыми ☀️', reply: [
        L('ulya', 'О! Как мёд и звёзды! То, что нужно!'),
      ], effect: { flag: { meadowPalette: 'sun' }, mood: 5 } },
      { id: 'rainbow', text: 'Всеми цветами сразу! 🌈', reply: [
        L('ulya', 'Смело! Мне нравится! Будет самый яркий праздник на свете!'),
      ], effect: { flag: { meadowPalette: 'rainbow' }, mood: 8, love: 2 } },
    ]),
    evening: S('d8-evening', 'Игра с Прыгом', [
      L('pryg', 'Хэмми! А давай поиграем в мячик, пока Уля дорисовывает? Прыг-скок!'),
      L('hammy', 'Давай! Только чур я первый кидаю!'),
      L('narrator', 'Мячик скачет по травке, и кажется, что даже облака улыбаются.'),
    ]),
    task: { kind: 'play', item: null, need: 2, text: 'Поиграй с Хэмми в мячик (кнопка 🎾)', ico: '🎾', reward: 26 },
    reward: { coins: 30, items: [['cookie', 2]] },
  },
  // ---------------- Day 9 ----------------
  {
    day: 9, id: 'big-cooking', title: 'Большая готовка', ico: '🥧',
    met: ['misha', 'hryunik', 'tisha'],
    morning: S('d9-morning', 'Пир горой', [
      L('narrator', 'С утра на полянке пахнет так вкусно, что даже бабочки слетелись посмотреть.'),
      L('misha', 'Я принёс последний горшочек мёда! Честно-честно, он был последний… а потом ещё один, но это уже запасной.'),
      L('hryunik', 'А я принёс клубнику! И… э-э… немного попробовал. Для качества!'),
      L('hammy', 'Давайте приготовим самый большой и вкусный пир для завтрашнего праздника!'),
    ], [
      { id: 'a', text: 'Испечь медовый пирог с Мишей', reply: [
        L('misha', 'Тёплый, большой, почти как мёд! Я буду размешивать тесто… точнее, пробовать его.'),
      ], effect: { items: [['pie', 1]], love: 4 } },
      { id: 'b', text: 'Сварить клубничное варенье с Хрюником', reply: [
        L('hryunik', 'Варенье! Хрю-хрю! Я буду следить за пенкой. И есть пенку.'),
      ], effect: { items: [['jam', 1]], love: 4 } },
    ]),
    evening: S('d9-evening', 'Тишина перед праздником', [
      L('narrator', 'Поздним вечером полянка тихо светится фонариками. Всё готово к завтрашнему дню.'),
      L('tisha', 'Знаешь… Я больше не чувствую себя лишним. Спасибо, что ты нас всех собрал(а).'),
      L('hammy', 'Это не я. Это наша дружба. И немного клубники!'),
      L('hryunik', 'Хрю! А можно завтра будет самый настоящий большой праздник? С тортом и свечками?'),
      L('hammy', 'Обязательно!'),
    ]),
    task: { kind: 'cook', item: null, need: 2, text: 'Приготовь угощение для праздника (2 раза)', ico: '🍳', reward: 28 },
    reward: { coins: 32, items: [['strawberry', 2], ['berry', 2]] },
  },
  // ---------------- Day 10 ----------------
  {
    day: 10, id: 'meadow-party', title: 'Праздник на полянке', ico: '🎉',
    met: ['ulya', 'pryg', 'romashka', 'hryunik', 'misha', 'tisha'],
    morning: S('d10-morning', 'Всё готово!', [
      L('narrator', 'Сегодня тот самый день! Полянка украшена, воздушные шарики покачиваются на ветру, а друзья уже собираются вместе.'),
      L('ulya', 'Я всё дорисовала! Смотри, какой плакат получился!'),
      L('pryg', 'А я принёс морковку! Для настроения!'),
      L('romashka', 'Угу! А я — сказку про маленького хомячка, который нашёл большой дом и настоящих друзей.'),
      L('hryunik', 'Хрю-хрю! Хэмми, пошли скорее, все тебя ждут!'),
    ]),
    evening: S('d10-evening', 'Праздник и свечки', [
      L('narrator', 'Вечером вся полянка собирается у стола. В центре — праздничный торт со свечками, в окнах горит тёплый свет.'),
      L('hryunik', 'Мы все очень рады, что ты у нас есть, Хэмми!'),
      L('hammy', 'А я рад(а), что вы есть! Без вас этот домик не был бы таким уютным.'),
      L('narrator', 'Загадай желание… и задуй свечки! ✨'),
    ]),
    task: { kind: 'feed', item: null, need: 3, text: 'Угости друзей и Хэмми (3 раза)', ico: '🍰', reward: 40 },
    reward: { coins: 60, items: [['seed_starberry', 1]], done: true },
  },
];

export function chapterForDay(day) {
  const i = Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(day) - 1));
  return CHAPTERS[i] || null;
}
export function isStoryDay(day) { return day >= 1 && day <= STORY_DAYS; }
export function sceneFor(day, slot) {
  if (!isStoryDay(day)) return null;
  const ch = CHAPTERS[day - 1];
  return ch && ch[slot] ? ch[slot] : null;
}
export function sceneKey(day, slot) { return `${day}:${slot}`; }

// build a daily task quest object from chapter.task
export function chapterQuest(chapter, dayKey) {
  if (!chapter || !chapter.task) return null;
  const t = chapter.task;
  return {
    day: dayKey, kind: t.kind, item: t.item || null, need: t.need, progress: 0, done: false, claimed: false,
    reward: t.reward, text: t.text, ico: t.ico, story: true, chapter: chapter.day,
  };
}

// plain-language story progress for the HUD chip, menu banner and tests
export function storyOverview(state) {
  const total = CHAPTERS.length;
  const day = Math.max(1, Math.floor(Number(state?.clock?.day) || 1));
  const flags = state?.flags || {};
  const ch = chapterForDay(Math.min(day, total));
  const title = ch?.title || '';
  const quest = state?.quest;
  const taskText = quest && quest.story && !quest.done
    ? `${quest.text} (${quest.progress || 0}/${quest.need})`
    : '';
  if (flags.endingSeen || flags.freeModeUnlocked) {
    return {
      stage: 'free', chapterNo: total, total, day, title,
      label: 'История пройдена',
      short: 'История пройдена · свобода',
      cta: 'free',
      goal: 'Все 10 глав и финальная сцена позади — свободный режим открыт!',
      hint: 'Меняй время суток, погоду, сезон и украшай остров.',
    };
  }
  if (flags.finalParty) {
    return {
      stage: 'ending-ready', chapterNo: total, total, day, title,
      label: 'Финал ждёт',
      short: 'Финал ждёт — нажми!',
      cta: 'ending',
      goal: 'Друзья собрались на полянке и ждут прощальной сцены.',
      hint: 'После неё откроется свободный режим.',
    };
  }
  if (day >= total) {
    return {
      stage: 'finale-pending', chapterNo: total, total, day, title,
      label: `Глава ${total} из ${total} · финал`,
      short: '🎉 Финал ждёт — нажми!',
      cta: 'finale',
      goal: taskText
        ? `Бонусное задание главы: ${taskText}`
        : (day > total
          ? 'Ты уже в песочнице после 10-й главы, но финальный праздник ещё не случился.'
          : 'Финальная глава! Доиграй день до вечера (20:00) — или начни финал прямо сейчас.'),
      hint: 'Нажми «Начать финал»: праздник с тортом, прощальная сцена и свободный режим.',
    };
  }
  return {
    stage: 'chapter', chapterNo: day, total, day, title,
    label: `Глава ${day} из ${total}`,
    short: `Глава ${day}/${total}: «${title}»`,
    cta: 'menu',
    goal: taskText
      ? `Бонусное задание главы: ${taskText}`
      : 'Живи день на полянке: сцены главы идут утром, днём и вечером (20:00).',
    hint: 'Задание дня — необязательный бонус. Спать можно в любой момент; сцены текущего дня лучше не пропускать.',
  };
}

// real-life birthday greeting scene (the key gift moment for Veronika)
export function realBirthdayScene(name) {
  const n = name || 'друг';
  return {
    id: 'real-birthday', title: '🎂 С днём рождения!',
    lines: [
      L('narrator', 'Сегодня особенный день. Солнце светит чуть ярче, а на полянке пахнет клубникой и праздником.'),
      L('hammy', `${n}… Я очень долго готовился к этому дню. 🐹💗`),
      L('hammy', 'Мне так повезло, что этот домик, этот садик и вся эта маленькая полянка теперь твои.'),
      L('hryunik', 'Хрю-хрю! Мы все тут! И Миша, и Тиша, и Прыг, и Ромашка, и Уля!'),
      L('misha', 'Желаем тебе столько счастья, сколько поместится в самый большой горшочек мёда. И ещё столько же сверху!'),
      L('tisha', 'А ещё — много тихих добрых вечеров и звёзд, которые всегда рядом.'),
      L('pryg', 'И чтобы всё, что ты посадишь, расцветало! Прыг-скок!'),
      L('romashka', 'Угу! И чтобы каждый день находился повод улыбнуться.'),
      L('ulya', 'А я нарисовала тебе праздник! Целый, разноцветный!'),
      L('hammy', `С днём рождения, ${n}! Пусть твой мир всегда будет полон маленьких чудес. Мы тебя очень любим! 🎂✨`),
    ],
  };
}

// morning/evening small talk after the story is done (sandbox days)
export function sandboxScene(day, slot, name) {
  if (slot === 'morning') return S(`sandbox-${day}-m`, 'Утро на полянке', [
    L('narrator', 'Новый день на полянке. Хэмми потягивается и улыбается солнышку.'),
    L('hammy', 'Доброе утро! Чем займёмся сегодня? Может, посадим что-нибудь или устроим праздник?'),
  ]);
  if (slot === 'evening') return S(`sandbox-${day}-e`, 'Вечерний чай', [
    L('narrator', 'Вечер опускается на полянку. В окнах загораются тёплые огоньки.'),
    L('hammy', 'Какой хороший был день… Спасибо, что ты рядом.'),
  ]);
  return null;
}

// ---------- choices / effects (pure, unit-tested) ----------
export function findChoice(scene, choiceId) {
  return scene && scene.choices ? scene.choices.find(c => c.id === choiceId) || null : null;
}

export function applyEffect(state, effect) {
  const summary = { coins: 0, items: [], love: 0, mood: 0, house: null, flags: [] };
  if (!state || !effect) return summary;
  if (effect.coins) { addCoins(state, effect.coins); summary.coins = effect.coins; }
  if (effect.love) { state.stats.love = clamp(state.stats.love + effect.love, 0, 100); summary.love = effect.love; }
  if (effect.mood) { state.stats.mood = clamp(state.stats.mood + effect.mood, 0, 100); summary.mood = effect.mood; }
  for (const [id, n] of (effect.items || [])) { addItem(state, id, n); summary.items.push({ id, n }); }
  if (effect.house) {
    state.houseOwned = state.houseOwned || { classic: true, strawberry: false };
    state.houseOwned[effect.house] = true;
    state.house = effect.house;
    summary.house = effect.house;
  }
  for (const [k, v] of Object.entries(effect.flag || {})) { state.flags[k] = v; summary.flags.push(k); }
  return summary;
}

// ---------- validation helpers for tests ----------
export function validateStory() {
  const errors = [];
  const seen = new Set();
  for (const ch of CHAPTERS) {
    if (!ch.title || !ch.task) errors.push(`chapter ${ch.day}: missing title/task`);
    for (const met of ch.met || []) if (!FRIENDS[met]) errors.push(`chapter ${ch.day}: unknown friend ${met}`);
    for (const slot of ['morning', 'noon', 'evening']) {
      const sc = ch[slot];
      if (!sc) continue;
      if (seen.has(sc.id)) errors.push(`duplicate scene id ${sc.id}`);
      seen.add(sc.id);
      if (!sc.lines || sc.lines.length < 2) errors.push(`${sc.id}: too few lines`);
      for (const ln of sc.lines) {
        if (!FRIENDS[ln.who]) errors.push(`${sc.id}: unknown speaker ${ln.who}`);
        if (!ln.text || ln.text.length < 3) errors.push(`${sc.id}: empty line`);
      }
      const ids = new Set();
      for (const c of sc.choices || []) {
        if (ids.has(c.id)) errors.push(`${sc.id}: duplicate choice ${c.id}`);
        ids.add(c.id);
        if (!c.text || !c.reply || !c.reply.length) errors.push(`${sc.id}/${c.id}: empty choice`);
        for (const ln of c.reply) if (!FRIENDS[ln.who]) errors.push(`${sc.id}/${c.id}: unknown speaker ${ln.who}`);
      }
    }
  }
  if (CHAPTERS.length <= 6) errors.push('story must be longer than 6 days');
  if (!CHAPTERS.some(ch => (ch.morning?.choices || []).some(c => c.effect?.house) || (ch.evening?.choices || []).some(c => c.effect?.house))) {
    errors.push('missing house choice');
  }
  return { ok: errors.length === 0, errors };
}

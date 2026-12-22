// ============ Hammy's voice: contextual, non-repeating dialogues (pure) ============

import { pickFresh, dear, weightedPick } from './util.js';
import { formatBirthday, daysUntilBirthday, timeOfDay, SEASON_RU } from './dates.js';

const MEM = new Map();
const L = (key, arr, rnd) => pickFresh(arr, key, MEM, rnd);

export function resetDialogueMemory() { MEM.clear(); }

// ---------- contextual helper ----------
export function makeCtx(over = {}) {
  const now = over.now || new Date();
  const stats = over.stats || { love: 50, food: 50, mood: 50, clean: 50 };
  const name = over.name || 'Друг';
  const bday = over.birthday || { month: 1, day: 1 };
  const date = over.date || now;
  const bdayToday = over.isBirthday ?? isBday(date, bday);
  const hour = over.hour ?? now.getHours();
  return {
    now, date, name, dear: dear(name), stats,
    birthday: bday,
    isBirthday: bdayToday,
    daysTo: over.daysTo ?? daysUntilBirthday(date, bday),
    time: over.time || timeOfDay(hour),
    hour,
    weather: over.weather || 'sunny',
    season: over.season || 'winter',
    streak: over.streak ?? 1,
    awayHours: over.awayHours ?? 0,
    daysTogether: over.daysTogether ?? 1,
    level: over.level || { idx: 0, title: 'Новое знакомство', ico: '🌱' },
    readyCrops: over.readyCrops ?? 0,
    quest: over.quest || null,
    firstMeeting: over.firstMeeting ?? false,
    ...over,
  };
}
function isBday(d, b) { return d.getMonth() + 1 === b.month && d.getDate() === b.day; }

// =================== INTRO / GREETING ===================
export function greetingLines(ctx, rnd) {
  const d = ctx.dear;
  if (ctx.isBirthday) {
    return [
      `${d}! Ты пришёл(ла)!! Сегодня же твой ДЕНЬ РОЖДЕНИЯ!! 🎂🎉`,
      `Я готовился целый год… Спрятал подарок, надул шарики и испёк торт!`,
      `С днём рождения, ${d}! Сегодня всё самое волшебное — специально для тебя! 💗`,
    ];
  }
  if (ctx.firstMeeting) {
    return [
      `${d}! Привет-привет!! 🐹💗`,
      `Я хомячок Хэмми, и теперь это наш общий уютный мирок. Я так тебя ждал!`,
      ctx.daysTo === 0
        ? `Кстати… у тебя же сегодня день рождения?! 🎂`
        : `А когда у тебя день рождения — я обязательно устрою праздник! 🎈`,
    ];
  }
  const lines = [];
  if (ctx.awayHours >= 20) {
    lines.push(L('greet-long', [
      `${d}! Ты вернулся(лась)!! Я так скучал! 🥹`,
      `${d}, наконец-то! Я уже все грядки пересчитал от скуки…`,
      `Ой! Это ты, ${d}! Я тебя ждал-ждал! 💗`,
    ], rnd));
  } else if (ctx.awayHours >= 6) {
    lines.push(L('greet-mid', [
      `С возвращением, ${d}! Как прошёл день? 🌷`,
      `${d}! Я как раз думал, когда ты заглянешь!`,
      `Привет-привет, ${d}! Я успел соскучиться!`,
    ], rnd));
  } else {
    lines.push(L('greet-short', [
      `${d}! Привет! Как хорошо, что ты здесь 💗`,
      `О, ${d}! Я так рад тебя видеть!`,
      `Приветик, ${d}! Чем займёмся?`,
      `${d}, это ты! А я как раз скучал… 🐹`,
    ], rnd));
  }
  if (ctx.streak >= 3) {
    lines.push(L('greet-streak', [
      `Мы вместе уже ${ctx.streak} дней подряд! Ты — мой герой! 🔥`,
      `${ctx.streak} дней подряд! Я веду счёт в своей маленькой тетрадочке 📒`,
      `Целых ${ctx.streak} дней подряд! Обожаю наши встречи!`,
    ], rnd));
  } else if (ctx.daysTo === 1) {
    lines.push(`Кстати… завтра твой день рождения! Я почти всё подготовил! 🎁`);
  } else if (ctx.readyCrops > 0) {
    lines.push(`Кстати, у нас на грядках кое-что поспело! 🌱`);
  } else {
    lines.push(L('greet-tail', [
      `Я тут приберёг для тебя кое-что в почтовом ящике 📮`,
      `Если что, я весь твой: и поиграть, и пообниматься!`,
      `Сегодня отличный день, чтобы просто побыть вместе ☺️`,
      `У меня сегодня прекрасное настроение — наверное, потому что ты пришёл(ла)!`,
    ], rnd));
  }
  return lines;
}

// =================== IDLE CHATTER ===================
export function idleLine(ctx, rnd) {
  if (ctx.isBirthday) {
    return L('idle-bday', [
      `Всё-таки день рождения — самый лучший праздник на свете! 🎂`,
      `Я до сих пор улыбаюсь, когда вспоминаю твой торт! 💗`,
      `С днём рождения ещё раз, ${ctx.dear}! Пусть этот год будет вкусным!`,
      `Сегодня тебе можно всё! Даже лишняя клубничка! 🍓`,
    ], rnd);
  }
  const s = ctx.stats;
  const entries = [];
  if (s.food < 30) entries.push(['hungry', 6]);
  if (s.clean < 30) entries.push(['messy', 5]);
  if (s.love < 25) entries.push(['lonely', 6]);
  if (s.mood < 30) entries.push(['bored', 5]);
  if (ctx.readyCrops > 0) entries.push(['harvest', 5]);
  if (ctx.weather === 'rain') entries.push(['rain', 4]);
  if (ctx.weather === 'snow') entries.push(['snow', 4]);
  if (ctx.weather === 'cloudy') entries.push(['cloudy', 1]);
  entries.push(['time-' + ctx.time, 2]);
  entries.push(['season-' + ctx.season, 1.5]);
  if (ctx.daysTo > 1 && ctx.daysTo <= 10) entries.push(['countdown', 3]);
  entries.push(['fun', 4]);
  const kind = weightedPick(entries, rnd);
  switch (kind) {
    case 'hungry': return L(kind, [
      `Ур-р-р… в животике пусто. Может, перекусим? 🍓`,
      `Знаешь, что мне сейчас снится? Бутерброд с клубничным вареньем…`,
      `Я не жадный, но клубничку бы сейчас… 🥺`,
      `Щёчки требуют еды! Срочно!`,
    ], rnd);
    case 'messy': return L(kind, [
      `Кажется, я немного запылился… Почистишь меня? 🫧`,
      `Я как будто в муке извалялся. Хочется блестеть! ✨`,
      `Пора приводить шубку в порядок!`,
    ], rnd);
    case 'lonely': return L(kind, [
      `Мне немножко одиноко… Посидишь со мной? 💗`,
      `Ты не забыл(а) про меня? Погладь, пожалуйста!`,
      `Я тут сам с собой разговариваю. Лучше поговори со мной!`,
    ], rnd);
    case 'bored': return L(kind, [
      `Стало скучновато… Может, поиграем в мячик? 🎾`,
      `Я уже три раза обошёл ковёр. Пора придумать что-нибудь весёлое!`,
      `Скучно-о-о… Давай поиграем или устроим звёздный дождь? 🌟`,
    ], rnd);
    case 'harvest': return L(kind, [
      `На грядках что-то поспело! Загляни в сад 🌱`,
      `Чую запах урожая! Кажется, пора собирать! 🧺`,
      `Я бы не отказался от свеженькой клубнички с грядки…`,
    ], rnd);
    case 'rain': return L(kind, [
      `Слышишь, как стучит дождик? А грядки-то он полил за нас! 🌧️`,
      `Люблю дождик: так уютно сидеть и слушать его шуршание ☔`,
      `Не забудь: дождик уже напоил наши растения!`,
    ], rnd);
    case 'snow': return L(kind, [
      `Смотри, снег! Белые мухи летают! ❄️`,
      `На улице снежок — самое время укутаться и попить чайку!`,
      `Интересно, у снежинок тоже есть щёчки?..`,
    ], rnd);
    case 'cloudy': return L(kind, [
      `Облака сегодня как вата. Так и хочется откусить кусочек! ☁️`,
      `Пасмурно, зато с тобой — тепло!`,
    ], rnd);
    case 'time-morning': return L(kind, [
      `Доброе утро! Я уже проснулся и умылся! ☀️`,
      `Утро — моё любимое время: столько всего можно успеть!`,
      `Солнышко встало — значит, и мы встаём!`,
    ], rnd);
    case 'time-day': return L(kind, [
      `Какой хороший день! Так бы и бегал по травке! 🌼`,
      `Днём так уютно: тепло, светло и ты рядом!`,
      `Я тут подумал: а что, если клубника — это ягода счастья?`,
    ], rnd);
    case 'time-evening': return L(kind, [
      `Вечер — время сказок и объятий 🌙`,
      `Солнышко садится… Скоро зажгутся фонарики!`,
      `Вечером так хорошо помечтать. О чём мечтаешь ты?`,
    ], rnd);
    case 'time-night': return L(kind, [
      `Уже поздно… Глазки слипаются. Я скоро пойду спать 💤`,
      `Ночью так красиво: звёзды, луна и тишина ✨`,
      `Совята не спят, а вот хомячки — очень даже!`,
    ], rnd);
    case 'season-winter': return L(kind, [
      `Зима! Самое время для тёплых объятий ❄️`,
      `Я бы сейчас зарылся в снежок… или в одеялко!`,
    ], rnd);
    case 'season-spring': return L(kind, [
      `Весна! Всё цветёт и пахнет! 🌸`,
      `Птички поют, цветочки растут — красота!`,
    ], rnd);
    case 'season-summer': return L(kind, [
      `Лето! Солнышко, ягодки и длинные деньки ☀️`,
      `Кажется, я скоро стану хомячком-солнышком!`,
    ], rnd);
    case 'season-autumn': return L(kind, [
      `Осень! Пахнет листиками и уютом 🍂`,
      `В такую погоду хорошо укутаться и помечтать…`,
    ], rnd);
    case 'countdown': return L(kind, [
      `До твоего дня рождения осталось ${ctx.daysTo} ${pluralDays(ctx.daysTo)}! Я уже волнуюсь! 🎈`,
      `Я тайком готовлю сюрприз ко дню рождения. Осталось ${ctx.daysTo} ${pluralDays(ctx.daysTo)}!`,
      `Считаю деньки: до праздника ${ctx.daysTo} ${pluralDays(ctx.daysTo)}!`,
    ], rnd);
    default: return L('fun', [
      `Я вот что подумал: ты — самый лучший человек на свете! 💗`,
      `Хочешь секрет? Хомячки умеют улыбаться во сне. Правда-правда!`,
      `А давай просто посидим рядом?`,
      `Если бы у меня было по десять щёчек, я бы всё равно не смог уместить всю свою любовь к тебе!`,
      `Как думаешь, если долго смотреть на звёзды, они помашут в ответ? ✨`,
      `Я сегодня видел(а) бабочку! Она была похожа на цветочек! 🦋`,
      `Наша ферма — лучшее место на свете. Ну, после твоих объятий!`,
      `Моя мечта — чтобы у тебя всегда было хорошее настроение ☺️`,
      `Я репетировал поздравление на всякий случай. Уже почти без запинки!`,
      `Говорят, если хомячка погладить, он становится счастливее. Проверим?`,
      `Ты знаешь, что хомячки могут прятать еду в щёчках? У меня там уютно!`,
      `Мне очень нравится, когда ты просто заходишь. Сразу становится теплее!`,
    ], rnd);
  }
}

function pluralDays(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'день';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'дня';
  return 'дней';
}
export function daysWord(n) { return pluralDays(n); }

// =================== CLICK / PET ===================
export function clickLine(ctx, rnd) {
  if (ctx.isBirthday) {
    return L('click-bday', [
      `Хихи! С днём рождения, ${ctx.dear}! 🎉`,
      `Щекотно! А сегодня можно и пощекотать — именинников можно!`,
      `Обнимаю тебя изо всех своих щёчек! 💗`,
      `Ура! Именинник(ца) меня тискает!`,
    ], rnd);
  }
  const pool = [
    `Хихи! Щекотно! 💗`, `Привет-привет!`, `Ты меня погладишь?`, `Я тут живу и жду тебя!`,
    `Ммм? Что-то вкусное?`, `Ой! Я чуть семечко не выронил!`, `Ещё разочек!`, `Хи-хи-хи!`,
    `Я не сплю! Я просто щурюсь от удовольствия!`, `У тебя самые тёплые ладошки!`,
  ];
  if (ctx.stats.clean < 30) pool.push(`Я, кажется, пыльный… но обниматься всё равно можно!`);
  if (ctx.stats.food < 30) pool.push(`Ты меня покормишь? Я почти пустой…`);
  return L('click', pool, rnd);
}

export function petLine(ctx, rnd) {
  if (ctx.isBirthday) return L('pet-bday', [
    `Сегодня тебя можно гладить целый день! С днём рождения! 🎂`,
    `Мурр… то есть пи-пи-пи! Я так счастлив!`,
  ], rnd);
  return L('pet', [
    'Хихи! Щекотно! 💗', 'Ммм… как приятно…', 'Ещё-ещё! Ты лучший человек в мире!',
    'Я сейчас растаю от нежности…', 'Мои щёчки уже розовые-розовые!', 'Обожаю твои руки!',
    'Так тепло и спокойно…', 'Ещё чуть-чуть — и я замурлычу!',
  ], rnd);
}

export function brushLine(ctx, rnd) {
  return L('brush', [
    'Ой, как приятно! Я сейчас буду блестеть! ✨', 'Чистюля-хомячок к вашим услугам! 🫧',
    'Моя шубка стала как облачко! ☁️', 'Ещё разок по спинке, пожалуйста!',
    'Теперь я самый сияющий хомячок на свете!', 'Так вот что чувствуют звёздочки, когда их начищают!',
  ], rnd);
}

// =================== ACTIONS ===================
export function feedLine(ctx, itemId, rnd, info) {
  const arr = info?.eatLines;
  if (arr && arr.length) return arr[Math.floor(rnd() * arr.length) % arr.length];
  return L('feed', ['Ням-ням… Можно ещё кусочек?', 'Вкуснотища!! *виляет щёчками*', 'Спасибо! Я тебя обожаю!'], rnd);
}
export function feedBirthdayLine(ctx, itemId) {
  return `Именинный кусочек — самый вкусный! С днём рождения, ${ctx.dear}! 🎂`;
}
export function hungryRefuseLine(ctx, rnd) {
  return L('refuse', [
    `Ой, я бы с радостью, но я уже такой сытый! Животик как шарик 🎈`,
    `Спасибо! Но я лопну, если съем ещё хоть крошечку!`,
    `Я бы съел, но щёчки уже полные! Давай попозже?`,
  ], rnd);
}
export function playLine(ctx, rnd) {
  if (ctx.isBirthday) return L('play-bday', [
    `Играть в день рождения — вдвойне веселее! ⭐`,
    `Урааа! Мячик! Лучший подарок — это мячик и ты!`,
  ], rnd);
  return L('play', [
    'Урааа! Люблю играть! ⭐', 'Поймал! …то есть это я упал.', 'Ещё разок, ну пожааалууста!',
    'Мячик! Мой любимый круглый друг!', 'Уф-ф, как весело! Я готов играть вечно!',
    'Беги, мячик, беги! Я за тобой!', 'Ты видел(а), как я прыгнул? Целых два сантиметра!',
  ], rnd);
}
export function giftLine(ctx, rnd) {
  return L('gift', [
    'Это мне?! 🥹💝', 'Ты самый лучший человек!!', 'Ой, спасибо-спасибо! *обнимает*',
    'Я спрячу это в самое надёжное место — в сердечко!', 'Подарки от тебя пахнут счастьем!',
  ], rnd);
}

export function harvestLine(ctx, cropId, rnd) {
  const c = { strawberry: '🍓', carrot: '🥕', sunflower: '🌻', starberry: '🌟' }[cropId] || '🧺';
  return L('harvest-' + cropId, [
    `Урожай! ${c} Прямо как в сказке!`, `Смотри, что мы вырастили: ${c}!`,
    `Наша грядка старалась не зря! ${c}`, `Свеженькое! Только с грядки! ${c}`,
  ], rnd);
}
export function plantLine(ctx, cropId, rnd) {
  const name = { strawberry: 'клубничка', carrot: 'морковка', sunflower: 'подсолнух', starberry: 'звёздочка' }[cropId] || 'растение';
  return L('plant-' + cropId, [
    `Расти, ${name}, большой и сладкой! 🌱`, `${name[0].toUpperCase() + name.slice(1)} посажена! Не забудь полить 💧`,
    `Каждое семечко — маленькое чудо. Ждём ${name}!`,
  ], rnd);
}
export function waterLine(ctx, rnd) {
  return L('water', [
    'Пей водичку, расти большой! 💧', 'Лей-лей! Земелька любит водичку!',
    'Водичка журчит — растению хорошо!', 'Скоро здесь будет целая полянка!',
  ], rnd);
}
export function rainWaterLine(n) {
  return n > 0 ? `Дождик полил ${n} ${n === 1 ? 'грядку' : n < 5 ? 'грядки' : 'грядок'} за нас! 🌧️` : '';
}

// =================== QUESTS / LEVEL / DAILY ===================
export function questIntroLine(quest, rnd) {
  if (!quest) return '';
  return L('quest-intro-' + quest.kind, [
    `У меня есть просьба: ${quest.text.toLowerCase()}! ${quest.ico}`,
    `Если не занят(а), ${quest.text.toLowerCase()} — я буду так счастлив! ${quest.ico}`,
    `Мечтаю: ${quest.text.toLowerCase()}. Поможешь? ${quest.ico}`,
  ], rnd);
}
export function questDoneLine(quest, rnd) {
  return L('quest-done', [
    `Ты выполнил(а) мою просьбу! Держи ${quest.reward} монеток 🪙`,
    `Ура! Ты настоящий друг! Вот тебе ${quest.reward} монеток 🪙`,
    `Спасибо огромное! Это тебе — ${quest.reward} монеток 🪙`,
  ], rnd);
}
export function levelUpLine(level, rnd) {
  return `Наши отношения крепнут! Теперь мы — ${level.title.toLowerCase()} ${level.ico}`;
}
export function mailLines(ctx, rnd, birthdayLetter) {
  if (birthdayLetter) return [
    `Сегодня в почтовом ящике для тебя особенное письмо! 💌`,
    `Там, в ящике, письмо… Оно от меня, с днём рождения! 🎂`,
  ];
  // always an array: callers pick [0] just like the birthday variant
  return [L('mail', [
    `Загляни в почтовый ящик — там для тебя подарочек! 📮`,
    `Я положил(а) тебе кое-что в почтовый ящик 📮`,
    `В ящике сюрприз! Тебе понравится! ✉️`,
  ], rnd)];
}
export function starGameLine(score, rnd) {
  if (score >= 15) return `Невероятно! Ты поймал(а) ${score} звёздочек! Ты — настоящий звездочёт! 🌟`;
  if (score >= 8) return `Ух ты, ${score} звёздочек! Целая горсть волшебства! ✨`;
  if (score >= 1) return `${score} звёздочек! Каждая — твоя! ✨`;
  return `Ничего-ничего! В следующий раз звёзды точно не уйдут! 🌟`;
}
export function sleepLine(rnd) {
  return L('sleep', [`Ффф… спать охота… 💤`, `Глазки закрываются… Спокойной ночи! 💤`, `Я баиньки. Не скучай без меня! 💤`], rnd);
}
export function wakeLine(rnd) {
  return L('wake', [`Доброе утречко! Как хорошо-о… ☀️`, `Ой, я уже проснулся! Привет! ☀️`, `*зевает* Я готов к новым приключениям!`], rnd);
}
export function nightClickLine(rnd) {
  return L('night-click', [`Тс-с… я сплю. Увидимся утром 🌙`, `*сонно* …семечко… побольше… 💤`, `Ещё пять минуточек… 😴`], rnd);
}
export function lowStatLine(stat, rnd) {
  if (stat === 'food') return L('low-food', [`Я голодный… Покорми меня, пожалуйста 🍓`, `В животике урчит… 🥺`], rnd);
  if (stat === 'clean') return L('low-clean', [`Я немного запылился… Почистишь? 🫧`, `Шубка просит щёточки!`], rnd);
  if (stat === 'love') return L('low-love', [`Мне тебя не хватало… Обними? 💗`, `Погладь меня, пожалуйста…`], rnd);
  return L('low-mood', [`Мне скучно… Давай поиграем? 🎾`, `Хочется немного веселья!`], rnd);
}

// =================== DAILY LETTER ===================
export function letterText(ctx, rnd, { birthday = false, seedName = '' } = {}) {
  const d = ctx.dear;
  if (birthday) {
    return L('letter-bday', [
      `С ДНЁМ РОЖДЕНИЯ, ${d}!! 🎉\n\nСегодня самый лучший день в году — ведь в этот день появился(ась) ты. Спасибо, что ты есть. Пусть каждый твой день будет таким же тёплым, как наши объятия, а все желания обязательно сбудутся!\n\nТвой Хэмми 🐹`,
      `Любимый(ая) ${d}! 💗\n\nПоздравляю тебя с днём рождения! Я целый год копил(а) для тебя эти монетки и семечко. Посади его — пусть счастья будет ещё больше!\n\nКрепко обнимаю, Хэмми 🐹`,
    ], rnd);
  }
  const base = [
    `Привет, ${d}! 💌\n\nКак хорошо, что ты снова заглянул(а) ко мне. Я положил(а) тебе немного монеток и семечко${seedName ? ' (' + seedName + ')' : ''} — пусть наша грядка растёт, а вместе с ней и наше настроение!\n\nТвой Хэмми 🐹`,
    `${d}, привет! ☀️\n\nСегодня отличный день, чтобы посадить что-нибудь новое и обняться. Держи подарочек: монетки и семечко${seedName ? ' — ' + seedName : ''}. Я очень рад(а), что ты рядом.\n\nХэмми 🐹`,
    `Мой любимый человек ${d}! 🍓\n\nПишу тебе из своего домика. На улице ${ctx.weather === 'rain' ? 'дождик' : ctx.weather === 'snow' ? 'снежок' : 'хорошая погода'}, а у меня в сердечке — солнышко, потому что ты пришёл(ла). Загляни в подарок: там монетки и семечко${seedName ? ' (' + seedName + ')' : ''}!\n\nОбнимаю, Хэмми 🐹`,
  ];
  return L('letter', base, rnd);
}

export function birthdayCountdownLine(ctx, rnd) {
  if (ctx.daysTo === 0) return `Сегодня твой день рождения! 🎂`;
  return L('countdown-click', [
    `До твоего дня рождения осталось ${ctx.daysTo} ${pluralDays(ctx.daysTo)}! Я уже готовлю сюрприз! 🎁`,
    `Ещё ${ctx.daysTo} ${pluralDays(ctx.daysTo)} — и будет праздник! 🎈`,
    `Твой день рождения уже совсем скоро: ${formatBirthday(ctx.birthday)}! Я считаю денечки!`,
  ], rnd);
}

export default { makeCtx, greetingLines, idleLine, clickLine, petLine, brushLine, feedLine, playLine, giftLine, harvestLine, plantLine, waterLine, starGameLine };

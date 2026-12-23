// ============ Ending cutscene — pure data (script + gathering formation) ============
// After day 10 evening party the whole meadow gang gathers in front of the camera,
// waves, says goodbye and leads the player into free mode.

export const ENDING_TITLE = 'Наша история · финал';
export const ENDING_BUTTON = '✨ Войти в свободный режим';
export const ENDING_CARD_TITLE = 'До встречи в свободном режиме!';
export const ENDING_CARD_TEXT = 'Приключения подходят к концу, но дружба остаётся.\nТеперь весь остров — твой, {name}: выбирай время суток, погоду и время года, двигай и добавляй предметы, устраивай праздники и просто будь рядом с друзьями ♡';

// stage centre & friend arc (friends stand on the far side of the meadow, facing the camera)
export const ENDING_STAGE = { hammy: { x: 0.6, z: 0.95, rot: 0.02 }, lookX: 0.6, lookZ: 3.0 };
export const ENDING_ARC = { cx: 0.6, cz: 0.6, radius: 3.0, degs: [195, 225, 255, 285, 315, 345] };
export const ENDING_FRIEND_ORDER = ['tisha', 'misha', 'romashka', 'pryg', 'hryunik', 'ulya'];
export const ENDING_CAMERA = { fx: 0.6, fy: 1.15, fz: 0.25, radius: 9.6, height: 4.55, az: 0.06, sway: 0.28, speed: 0.16, push: 0.16 };

// deterministic gathering spots: 6 friends in a friendly arc around the stage
export function endingFormation() {
  const { cx, cz, radius, degs } = ENDING_ARC;
  const lookX = ENDING_STAGE.lookX, lookZ = ENDING_STAGE.lookZ;
  const friends = ENDING_FRIEND_ORDER.map((who, i) => {
    const a = degs[i] * Math.PI / 180;
    const x = cx + Math.cos(a) * radius;
    const z = cz + Math.sin(a) * radius;
    // face the camera / the front of the meadow so everyone is seen waving
    const rot = Math.atan2(lookX - x, lookZ - z);
    return { who, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, rot };
  });
  return { hammy: { ...ENDING_STAGE.hammy }, friends };
}

export function endingScene(name = 'друг') {
  const n = String(name || 'друг').trim() || 'друг';
  return {
    id: 'ending',
    title: ENDING_TITLE,
    lines: [
      { who: 'narrator', text: 'Вечер опускается на полянку. Все друзья собрались вместе — рядом, плечом к плечу.' },
      { who: 'hryunik', text: 'Хрю-хрю! Вот и подходит к концу наша большая история… Но не грусти!' },
      { who: 'misha', text: 'Ведь мы всё ещё друзья. Самые настоящие! А это важнее любых приключений.' },
      { who: 'tisha', text: 'На этот раз наши приключения подходят к концу… но мы всё ещё остаёмся друзьями.' },
      { who: 'pryg', text: 'И обязательно увидимся снова — в свободном режиме! Прыг-скок!' },
      { who: 'romashka', text: 'Угу! Теперь ты можешь менять время суток, погоду и время года — одним касанием!' },
      { who: 'ulya', text: 'И украшать остров как настоящий дизайнер: двигать, добавлять и убирать что захочешь!' },
      { who: 'hammy', text: `${n}, спасибо, что ты рядом. Мы тебя очень любим! 💗` },
      { who: 'narrator', text: 'На этот раз наши приключения подходят к концу, но мы всё ещё остаёмся друзьями — и увидимся в свободном режиме!' },
    ],
  };
}

export const ENDING_FAREWELL = 'На этот раз наши приключения подходят к концу, но мы всё ещё остаёмся друзьями — и увидимся в свободном режиме!';

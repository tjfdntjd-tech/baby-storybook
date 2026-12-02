/*
 * scenes.js — 그림 주문서용 영어 장면 묘사
 *
 * 이야기 글(stories.js)은 그대로 두고, 그림 모델에는 이 영어 묘사를 보냅니다.
 * 아기와 동물 친구의 외형은 모든 쪽에서 같은 문장을 써서 캐릭터가 흔들리지 않게 합니다.
 * 아기 외형은 BABY_LOOK 한 곳만 고치면 모든 그림에 반영됩니다.
 */

// 성별을 고르지 않은 예전 책은 이 값으로 그려요. ('boy' 또는 'girl')
const DEFAULT_BABY_SEX = 'boy';

// 아기 외형: 성별에 따라 머리 모양과 옷 색을 다르게 합니다.
function babyLook(sex) {
  return sex === 'girl'
    ? 'The baby protagonist is a baby girl: a chubby baby with a small tuft of dark hair tied with a tiny pink bow, rosy cheeks, ' +
      'wearing a soft pink onesie. Keep this exact look on every page.'
    : 'The baby protagonist is a baby boy: a chubby baby with short dark hair, rosy cheeks, ' +
      'wearing a soft mint-green onesie. Keep this exact look on every page.';
}

const CHARACTER_LOOK =
  'Rabbit: a small fluffy white rabbit with four legs. Bear: a round brown teddy bear with four legs. ' +
  'Bird: a small blue songbird with two wings and two legs. Keep these looks identical on every page.';

// 신체 규칙: 팔다리 개수를 고정합니다.
const ANATOMY =
  'Anatomy must be correct: the baby has exactly two arms, two hands with five fingers each, and two legs. ' +
  'No extra arms, legs or fingers. Every figure has the correct number of limbs.';

// 자세 규칙: 아기가 가구 위에 올라가지 않게 합니다.
const POSE =
  'Babies are never placed on top of tables, shelves or furniture. The baby sits on a soft floor cushion or rug, ' +
  'or is held in a parent’s arms. Tables stay at their normal height with the baby beside them, not on them.';

const SCENES = {
  hundred_days: {
    cover: 'the baby sitting on a soft cushion on the floor beside a low celebration table, holding a yellow rattle, with rice cakes, fruit and a small cake on the table, a rabbit and a bear beside.',
    pages: [
      'A cozy bedroom in the morning, warm sunlight streaming through the window onto a white blanket, the baby waking up in a crib and smiling.',
      'The baby sitting on a soft rug, gripping a yellow rattle toy, a cheerful curious expression.',
      'Mom and dad arranging a low wooden table with rice cakes, fruit and a small cake in a warm dining room, the baby watching from a cushion.',
      'A yellow rattle rolling across the floor and disappearing under a low table, the baby looking down curiously.',
      'A fluffy white rabbit hopping into the room with ears perked up, the baby looking at it with delight.',
      'A round brown teddy bear gently lifting the edge of the table, a small blue songbird perched on a branch pointing toward the rattle.',
      'The baby happily shaking the yellow rattle, the rabbit, bear and bird smiling around the table, soft petals falling in the air.',
      'Grandmother and grandfather entering through a doorway with gifts, the whole family gathered around the table, all smiling.',
      'The baby sitting in a high chair beside the table reaching for a small rice cake, a messy-cheeked happy face, family clapping in the background.',
      'The baby asleep in the crib at night, soft moonlight through the window, the same cozy bedroom as the morning.',
    ],
  },
  first_birthday: {
    cover: 'the baby on a first-birthday morning sitting beside a small brown teddy bear, with balloons and a cake nearby, bright and joyful.',
    pages: [
      'A bright morning in a room decorated with balloons, the baby sitting up in a crib, sunlight sparkling.',
      'The baby hugging a small brown teddy bear, both looking at the viewer with a gentle smile, soft rug in the background.',
      'A round birthday cake with a single lit candle on a table, the baby sitting on a cushion on the floor watching with wide eyes, Mom beside.',
      'A red balloon bursting with a small puff, the baby’s eyes wide with surprise, a few balloon scraps floating down.',
      'A fluffy white rabbit running toward a carrot field, ears flapping, determined expression.',
      'A blue songbird carrying a blue balloon in its beak, a round brown teddy bear pulling a yellow balloon, the room filling with balloons.',
      'A room full of colorful balloons, the baby clapping happily, the rabbit, bear, bird and family celebrating together.',
      'A first-birthday table with a spool of thread, a book and a stack of banknotes laid out on a cloth, the baby sitting on a cushion on the floor in front of them and holding the teddy bear, thinking.',
      'The baby holding up a book with a proud smile, family clapping in the background.',
      'The baby asleep with the teddy bear in the crib in the evening, the same room as the morning, a single candle glow.',
    ],
  },
  bedtime: {
    cover: 'the baby in star-patterned pajamas under a glowing night sky, a big smiling moon above, a soft blanket covered with little stars.',
    pages: [
      'A sunset glow through a window into a cozy bedroom, the baby in star-patterned pajamas after a bath, warm orange and lavender colors.',
      'Mom gently draping a blanket covered with little glowing stars over the baby in the crib, soft lamp light.',
      'A big round moon with a friendly smiling face in the night sky, seen through the window.',
      'The baby lying awake in the crib with wide open eyes, looking up at the stars through the window.',
      'A first star gliding down from the sky with a gentle glow, singing softly next to the crib.',
      'A second star twinkling beside a fluffy white rabbit lying down with its ears folded, next to the crib.',
      'A third star yawning, the baby’s eyelids drooping, a sleepy and cozy scene.',
      'The moon spreading a soft cloud blanket over the sleeping baby, peaceful and calm.',
      'Mom sitting beside the crib patting the baby’s back gently, warm lamp light, a calm lullaby mood.',
      'The same bedroom at dawn with soft morning light, the moon and stars fading, the baby sleeping peacefully.',
    ],
  },
  animal_adventure: {
    cover: 'the baby in a small green backpack walking on a sunny forest path, with a rabbit, a bear and a blue songbird beside.',
    pages: [
      'A sunny forest path with light filtering through the leaves, the baby wearing a small green backpack and walking happily.',
      'Close-up of a small green backpack open with an apple and a folded map inside, the baby peeking in excitedly.',
      'A fluffy white rabbit hopping up to the baby on a forest path, ears perked, waving a paw.',
      'A tiny baby bird fallen on the forest floor beneath a tree, the baby kneeling beside it with a concerned look.',
      'The rabbit jumping up toward a high branch where a nest sits, looking up, not quite reaching it.',
      'The bear gently shaking a tree trunk while the nest sways higher up, the bear looking puzzled.',
      'A mother bird flying down to the nest, the baby carefully lifting the small bird up toward the nest.',
      'A woodland clearing party: a bear holding a honey pot, a rabbit with carrots, a songbird singing, the whole forest happy.',
      'The baby walking back along the forest path at sunset, waving goodbye to the animals, backpack on.',
      'The same forest path at sunrise, sunlight sparkling through the trees, the baby ready for another adventure.',
    ],
  },
};

// 그림 주문서에 쓸 장면 묘사를 꺼냅니다. (pageIndex: 0 = 본문 첫 쪽)
function getSceneVisual(themeId, pageIndex) {
  const set = SCENES[themeId] || SCENES.bedtime;
  return set.pages[pageIndex] || set.pages[0];
}

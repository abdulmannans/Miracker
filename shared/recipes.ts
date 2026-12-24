import type { Preferences } from './preferences.ts'
import { dayOffset, type Account } from './health.ts'

// One serving. Treat ingredient lists, tags and preparation text as a unit
// when adding a dish. No unlisted dressings or optional toppings.
function dish(
  id: string,
  name: string,
  minutes: number,
  ingredients: string,
  steps: string,
  tags: string[] = [],
) {
  return { id, name, minutes, ingredients: ingredients.split('|'), steps: steps.split('|'), tags }
}
const indianBreakfast = [
  dish(
    'apple-oats',
    'Apple & walnut oats',
    10,
    '½ cup rolled oats|1 cup milk|1 diced apple|1 tbsp walnuts',
    'Simmer the oats in milk for 6 minutes, stirring often.|Fold in the apple and finish with crushed walnuts.',
    ['Milk', 'Tree nuts', 'Gluten'],
  ),
  dish(
    'besan',
    'Besan chilla & curd',
    15,
    '½ cup besan (chickpea flour)|½ cup water|¼ tsp cumin|¼ cup chopped spinach|1 tsp sunflower oil|¼ cup plain curd (milk)',
    'Whisk the flour, water, cumin and spinach together.|Heat the oil, spread two thin pancakes and cook each on both sides until cooked through. Serve with curd.',
    ['Milk'],
  ),
  dish(
    'omelette',
    'Garden omelette',
    12,
    '2 eggs|¼ cup diced tomato|¼ cup spinach|1 tsp sunflower oil|1 slice whole wheat bread',
    'Soften the tomato and spinach in the oil. Beat the eggs and pour into the pan.|Cook until fully set throughout. Toast the bread and serve alongside.',
    ['Egg', 'Wheat', 'Gluten'],
  ),
  dish(
    'dalia',
    'Vegetable dalia',
    20,
    '⅓ cup cracked wheat|½ cup diced carrots and peas|1 cup water|¼ tsp cumin|¼ cup plain curd (milk)',
    'Dry toast the wheat and cumin for 2 minutes.|Add the vegetables and water. Cover and simmer until tender, about 15 minutes. Serve with curd.',
    ['Wheat', 'Gluten', 'Milk'],
  ),
  dish(
    'moong',
    'Mint moong chilla',
    16,
    '½ cup moong bean flour|½ cup water|1 tsp sunflower oil|¼ cup mint leaves|1 tbsp lemon juice',
    'Blend the mint, lemon and a spoon of water into chutney.|Whisk the flour with remaining water. Spread two thin pancakes in an oiled pan. Cook both sides until cooked through and serve with chutney.',
  ),
  dish(
    'guava',
    'Guava & yogurt oats',
    10,
    '½ cup rolled oats|1 cup water|½ guava, chopped|¼ cup plain yogurt (milk)',
    'Simmer oats and water for 6 minutes, stirring.|Allow to cool slightly. Top with guava and yogurt.',
    ['Milk', 'Gluten'],
  ),
  dish(
    'poha',
    'Peanut poha',
    12,
    '¾ cup flattened rice|¼ cup peas|1 tbsp roasted peanuts|1 tsp sunflower oil|¼ tsp turmeric|¼ cup plain curd (milk)',
    'Rinse flattened rice briefly and drain. Heat oil, add turmeric and cook the peas until tender.|Fold in rice and peanuts and steam for 4 minutes. Serve with curd.',
    ['Peanuts', 'Milk'],
  ),
  dish(
    'lemon-poha',
    'Lemon & carrot poha',
    12,
    '¾ cup flattened rice|½ cup grated carrot|1 tsp sunflower oil|1 tbsp lemon juice|¼ tsp mustard seeds',
    'Rinse and drain the rice. Heat oil and mustard seeds in a covered pan until they pop.|Stir in carrot and cook for 3 minutes. Add rice and steam for 4 minutes. Finish with lemon.',
  ),
]
const indianMain = [
  dish(
    'bhindi',
    'Chicken masala & bhindi',
    18,
    '90 g cooked chicken|1 cup sliced okra|½ cup crushed tomato|½ tsp ground coriander|1 tsp sunflower oil|1 wheat roti',
    'Sauté okra in oil until tender. Add tomato and coriander and simmer until thick.|Stir in chicken and heat through. Serve with warm roti.',
    ['Chicken', 'Wheat', 'Gluten'],
  ),
  dish(
    'rajma',
    'Rajma rice bowl',
    15,
    '¾ cup cooked kidney beans|½ cup cooked rice|½ cup crushed tomato|½ tsp ground cumin|1 diced cucumber',
    'Simmer beans, tomato and cumin for 10 minutes, crushing a few beans to thicken.|Spoon over warm rice and serve with cucumber.',
  ),
  dish(
    'lauki',
    'Fish & lauki curry',
    20,
    '100 g cooked white fish|1 cup diced bottle gourd|½ cup crushed tomato|½ tsp turmeric|½ cup water|½ cup cooked rice',
    'Simmer bottle gourd with tomato, water and turmeric until soft.|Fold in flaked fish, heat through and serve with warm rice.',
    ['Fish'],
  ),
  dish(
    'chicken-roti',
    'Chicken vegetable wrap',
    12,
    '90 g cooked chicken|½ cup shredded cabbage|½ cup grated carrot|1 wheat roti|1 tsp sunflower oil|¼ tsp cumin',
    'Sauté the cumin, cabbage and carrot in oil until soft.|Add shredded chicken, heat through and roll in a warm roti.',
    ['Chicken', 'Wheat', 'Gluten'],
  ),
  dish(
    'bhurji',
    'Tofu bhurji',
    12,
    '100 g plain tofu (soy)|1 diced tomato|¼ tsp turmeric|1 tsp sunflower oil|1 wheat roti|½ sliced cucumber',
    'Soften tomato with oil and turmeric. Crumble in tofu and cook for 5 minutes.|Serve with warm roti and cucumber.',
    ['Soy', 'Wheat', 'Gluten'],
  ),
  dish(
    'pulao',
    'Chicken pulao & raita',
    15,
    '90 g cooked chicken|½ cup cooked rice|1 cup carrots and peas|1 tsp sunflower oil|½ tsp cumin|¼ cup plain yogurt (milk)|½ grated cucumber',
    'Sauté the cumin and vegetables in oil until tender. Fold in chicken and rice and heat through.|Mix yogurt with cucumber and serve alongside.',
    ['Chicken', 'Milk'],
  ),
  dish(
    'chole',
    'Chole & cabbage',
    15,
    '¾ cup cooked chickpeas|1 cup shredded cabbage|½ cup crushed tomato|½ tsp cumin|1 wheat roti',
    'Simmer chickpeas in tomato with cumin for 6 minutes.|Fold in cabbage and cook until tender. Serve with warm roti.',
    ['Wheat', 'Gluten'],
  ),
  dish(
    'beans-fish',
    'Lemon fish & green beans',
    12,
    '100 g cooked white fish|1 cup green beans|1 tbsp lemon juice|¼ tsp black pepper|½ cup cooked rice',
    'Steam the green beans until tender. Heat the fish and rice through.|Season with pepper and lemon and serve with the beans.',
    ['Fish'],
  ),
  dish(
    'tikka',
    'Spiced chicken & cabbage',
    15,
    '90 g cooked chicken|1 cup shredded cabbage|½ tsp paprika|¼ cup plain yogurt (milk)|1 wheat roti|1 tsp sunflower oil',
    'Coat chicken in yogurt and paprika. Cook cabbage in oil until soft.|Add chicken and heat through. Spoon into a warm roti.',
    ['Chicken', 'Milk', 'Wheat', 'Gluten'],
  ),
  dish(
    'masoor',
    'Masoor & cauliflower',
    15,
    '¾ cup cooked red lentils|1 cup cauliflower florets|½ cup water|¼ tsp turmeric|1 wheat roti',
    'Simmer cauliflower with turmeric and water until tender.|Add lentils, simmer until thick and serve with warm roti.',
    ['Wheat', 'Gluten'],
  ),
  dish(
    'chana',
    'Cucumber chana bowl',
    8,
    '¾ cup cooked chickpeas|½ cup cooked rice|1 chopped cucumber|1 tbsp lemon juice|¼ tsp cumin',
    'Toss the chickpeas and cucumber with lemon and cumin.|Serve over warm rice.',
  ),
  dish(
    'fish-tikka',
    'Paprika fish & rice',
    12,
    '100 g cooked white fish|1 cup green beans|½ tsp paprika|1 tsp sunflower oil|½ cup cooked rice',
    'Cook beans with oil and paprika until tender.|Gently fold in fish, heat through and serve over warm rice.',
    ['Fish'],
  ),
  dish(
    'dal-okra',
    'Moong dal & okra',
    18,
    '¾ cup cooked split moong beans|1 cup sliced okra|¼ tsp cumin|1 tsp sunflower oil|1 wheat roti',
    'Sauté okra with cumin in oil until tender.|Stir in beans and a splash of water. Simmer for 5 minutes and serve with roti.',
    ['Wheat', 'Gluten'],
  ),
  dish(
    'stew',
    'Chicken & vegetable stew',
    18,
    '90 g cooked chicken|1 cup diced carrots and beans|1 cup water|1 tsp grated ginger|½ cup cooked rice',
    'Simmer the vegetables and ginger in water for 12 minutes or until tender.|Stir in chicken and heat through. Serve over warm rice.',
    ['Chicken'],
  ),
  dish(
    'palak',
    'Palak dal & rice',
    12,
    '¾ cup cooked yellow lentils|1 cup spinach|½ cup cooked rice|¼ tsp cumin|½ cup water',
    'Simmer lentils with cumin and water until creamy.|Fold in spinach and cook for 3 minutes. Serve with warm rice.',
  ),
]
const other = [
  {
    cuisine: 'Mediterranean',
    breakfast: [
      dish(
        'fig',
        'Fig yogurt bowl',
        5,
        '¾ cup plain yogurt (milk)|2 sliced figs|1 tbsp pumpkin seeds',
        'Spoon yogurt into a bowl.|Arrange the figs on top and sprinkle with seeds.',
        ['Milk'],
      ),
      dish(
        'tomato',
        'Tomato & white beans',
        8,
        '¾ cup cooked white beans|1 chopped tomato|1 tsp olive oil|4 basil leaves',
        'Warm the beans and tomato in oil until soft.|Mash lightly and top with torn basil.',
      ),
    ],
    main: [
      dish(
        'lentil',
        'Lemony lentil salad',
        8,
        '¾ cup cooked lentils|1 diced cucumber|1 diced tomato|1 tbsp lemon juice|1 tsp olive oil',
        'Whisk the oil and lemon.|Toss with the lentils and diced vegetables.',
      ),
      dish(
        'quinoa',
        'Herbed quinoa',
        10,
        '½ cup cooked quinoa|½ cup cooked white beans|½ cup diced peppers|1 tbsp chopped parsley|1 tsp olive oil',
        'Sauté peppers in oil until soft.|Fold in quinoa and beans, heat through and finish with parsley.',
      ),
      dish(
        'greek',
        'Cucumber feta bowl',
        8,
        '½ cup cooked chickpeas|1 cucumber|1 tomato|30 g feta cheese (milk)|1 tbsp lemon juice',
        'Dice the vegetables and mix with chickpeas.|Crumble feta on top and dress with lemon juice.',
        ['Milk'],
      ),
    ],
  },
  {
    cuisine: 'Middle Eastern',
    breakfast: [
      dish(
        'ful',
        'Lemon ful',
        10,
        '¾ cup cooked fava beans|1 tbsp lemon juice|1 tsp olive oil|¼ tsp cumin',
        'Warm beans and cumin in a little water.|Crush gently and top with lemon and olive oil.',
      ),
      dish(
        'date',
        'Date & cinnamon millet',
        8,
        '¾ cup cooked millet|2 chopped dates|¼ tsp cinnamon|½ cup water',
        'Simmer millet and dates with the water until creamy.|Finish with cinnamon.',
      ),
    ],
    main: [
      dish(
        'mujaddara',
        'Lentil rice & onion',
        18,
        '½ cup cooked lentils|½ cup cooked rice|1 sliced onion|1 tsp olive oil|¼ tsp cumin',
        'Brown the onion slowly in oil for 12 minutes.|Fold in rice, cumin and lentils. Heat through.',
      ),
      dish(
        'parsley',
        'Parsley chickpea salad',
        10,
        '¾ cup cooked chickpeas|½ cup chopped parsley|1 chopped tomato|1 tbsp lemon juice|1 tsp olive oil',
        'Combine the chickpeas, tomato and parsley.|Dress with lemon and olive oil.',
      ),
      dish(
        'tahini',
        'Tahini & carrot bowl',
        12,
        '1 cup steamed carrot|¾ cup cooked lentils|1 tbsp tahini (sesame)|1 tbsp lemon juice',
        'Whisk tahini with lemon and a spoon of water.|Layer the carrot over lentils and drizzle with dressing.',
        ['Sesame'],
      ),
    ],
  },
  {
    cuisine: 'Mexican',
    breakfast: [
      dish(
        'avocado',
        'Avocado & bean tostadas',
        8,
        '2 corn tortillas|½ avocado|½ cup cooked black beans|1 tbsp lime juice',
        'Toast tortillas in a dry pan until crisp.|Mash avocado with lime and spread over tortillas. Top with warm beans.',
      ),
      dish(
        'papaya',
        'Papaya lime bowl',
        6,
        '1 cup diced papaya|½ cup cooked quinoa|1 tbsp pumpkin seeds|1 tbsp lime juice',
        'Spoon quinoa into a bowl and add papaya.|Top with seeds and lime juice.',
      ),
    ],
    main: [
      dish(
        'pinto',
        'Pinto tacos',
        10,
        '2 corn tortillas|¾ cup cooked pinto beans|½ cup shredded cabbage|1 tbsp lime juice',
        'Warm the tortillas and beans separately.|Fill with beans, then top with cabbage and lime.',
      ),
      dish(
        'salsa',
        'Corn salsa rice',
        10,
        '½ cup cooked corn|½ cup cooked black beans|½ cup cooked rice|1 chopped tomato|1 tbsp lime juice',
        'Mix corn and tomato with lime juice.|Warm beans and rice and cover with the salsa.',
      ),
      dish(
        'pepper',
        'Pepper & bean skillet',
        15,
        '1 sliced bell pepper|¾ cup cooked kidney beans|1 tsp olive oil|¼ tsp paprika|½ avocado',
        'Sauté pepper in oil with paprika until soft.|Stir in beans and heat through. Serve with sliced avocado.',
      ),
    ],
  },
  {
    cuisine: 'East Asian',
    breakfast: [
      dish(
        'congee',
        'Ginger rice porridge',
        20,
        '½ cup cooked rice|1½ cups water|½ tsp grated ginger|1 sliced spring onion',
        'Simmer rice with water and ginger for 15 minutes, stirring frequently.|Stir until creamy and top with spring onion.',
      ),
      dish(
        'sweet-potato',
        'Sweet potato millet',
        12,
        '½ cup steamed sweet potato|½ cup cooked millet|½ cup water|1 tsp grated ginger',
        'Mash sweet potato and combine with millet, ginger and water.|Simmer for 8 minutes until creamy.',
      ),
    ],
    main: [
      dish(
        'ginger',
        'Ginger mushroom rice',
        15,
        '1 cup sliced mushrooms|½ cup cooked rice|½ cup cooked green peas|1 tsp ginger|1 tsp sunflower oil',
        'Sauté the mushrooms and ginger in hot oil until cooked.|Stir in peas and rice and heat through.',
      ),
      dish(
        'tofu',
        'Sesame tofu',
        15,
        '100 g plain tofu (soy)|1 cup chopped bok choy|1 tsp sesame oil|½ cup cooked rice',
        'Cube tofu and brown in oil.|Fold in bok choy, cook until tender and serve with warm rice.',
        ['Soy', 'Sesame'],
      ),
      dish(
        'cabbage',
        'Cabbage rice noodles',
        15,
        '1 cup cooked rice noodles|1 cup shredded cabbage|½ cup cooked peas|1 tsp sunflower oil|1 tsp grated ginger',
        'Fry ginger and cabbage in oil until softened.|Add peas and noodles and toss until hot.',
      ),
    ],
  },
]
export const catalogue = [
  { cuisine: 'Indian', breakfast: indianBreakfast, main: indianMain },
  ...other,
].flatMap((c) =>
  [...c.breakfast, ...c.main].map((r) => ({ ...r, cuisine: c.cuisine, breakfast: c.breakfast.includes(r) })),
)
export function eligible(p: Preferences, meal: string) {
  if (!p.meals || !['Breakfast', 'Lunch', 'Dinner'].includes(meal)) return []
  const avoid = p.avoid
    .toLowerCase()
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
  const banned: Record<string, string[]> = {
    Vegan: ['Milk', 'Egg', 'Fish', 'Shellfish', 'Chicken'],
    Vegetarian: ['Chicken', 'Fish', 'Shellfish', 'Egg'],
    Pescatarian: ['Chicken'],
  }
  return catalogue
    .filter((r) => {
      if (r.breakfast !== (meal === 'Breakfast') || (p.cuisines.length && !p.cuisines.includes(r.cuisine)))
        return false
      if (r.tags.some((tag) => p.allergies.includes(tag) || banned[p.diet]?.includes(tag))) return false
      const text = [r.name, ...r.ingredients, ...r.steps, ...r.tags].join(' ').toLowerCase()
      return !avoid.some((k) => text.includes(k))
    })
    .map((r) => ({
      ...r,
      ingredients: r.ingredients.map((i) =>
        p.halal ? i.replace('cooked chicken', 'cooked halal-certified chicken') : i,
      ),
    }))
}
export function optionsFor(user: Account, day: string, meal: string) {
  const p = user.profile?.prefs
  if (!p || !user.profile?.tracks.includes(meal)) return []
  const list = eligible(p, meal)
  if (!list.length) return []
  const n = Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000)
  const index =
    (n + (meal === 'Dinner' ? Math.ceil(list.length / 2) : 0) + (list.length === 7 ? Math.floor(n / 7) : 0)) %
    list.length
  const ordered = [...list.slice(index), ...list.slice(0, index)]
  const saved = (date: string, kind: string) =>
    user.logs?.find((log) => log.kind === kind && log.day === date)?.value
  const pick = saved(day, meal)
  const yest = saved(dayOffset(day, -1), meal)
  const other = meal === 'Dinner' ? 'Lunch' : 'Dinner'
  const avoid = meal === 'Breakfast' ? undefined : saved(day, other)
  // Saved swaps remain first only while still in the eligible set.
  const cost = (id: string) => (id === pick ? -1 : id === avoid ? 2 : id === yest ? 1 : 0)
  return ordered.sort((a, b) => cost(a.id) - cost(b.id))
}

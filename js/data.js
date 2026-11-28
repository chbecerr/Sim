// Static content: products, people, names, palettes.

export const CATS = {
  fruit: { name: 'Fresh Fruit', emoji: '🍎', color: '#e8463c', items: [
    ['Gala Apples', 3.49, '🍎'], ['Bananas', 1.29, '🍌'], ['Navel Oranges', 3.99, '🍊'], ['Red Grapes', 4.49, '🍇'],
    ['Strawberries', 4.99, '🍓'], ['Lemons', 0.79, '🍋'], ['Pears', 2.99, '🍐'], ['Blueberries', 5.49, '🫐'], ['Pineapple', 3.99, '🍍'], ['Watermelon', 6.99, '🍉']] },
  veg: { name: 'Vegetables', emoji: '🥦', color: '#58b447', items: [
    ['Broccoli', 2.49, '🥦'], ['Carrots', 1.99, '🥕'], ['Tomatoes', 3.29, '🍅'], ['Avocados', 1.79, '🥑'], ['Romaine Lettuce', 2.79, '🥬'],
    ['Potatoes 5lb', 4.99, '🥔'], ['Yellow Onions', 1.49, '🧅'], ['Garlic', 0.99, '🧄'], ['Bell Peppers', 1.69, '🫑'], ['Cucumbers', 0.99, '🥒'], ['Corn', 0.69, '🌽'], ['Mushrooms', 3.49, '🍄']] },
  dairy: { name: 'Dairy & Eggs', emoji: '🥛', color: '#e9eef5', items: [
    ['Whole Milk', 3.79, '🥛'], ['Oat Milk', 4.49, '🥛'], ['Free-Range Eggs', 4.99, '🥚'], ['Butter', 5.29, '🧈'], ['Greek Yogurt', 1.49, '🥣'],
    ['Cheddar Cheese', 5.99, '🧀'], ['Brie', 7.99, '🧀'], ['Heavy Cream', 3.99, '🥛']] },
  drinks: { name: 'Beverages', emoji: '🧃', color: '#f0a42b', items: [
    ['Sparkling Water', 1.29, '💧'], ['Cola 2L', 2.49, '🥤'], ['Orange Juice', 4.29, '🧃'], ['Iced Coffee', 3.49, '🧋'], ['Kombucha', 3.99, '🍶'], ['Energy Drink', 2.99, '⚡'], ['Spring Water 6pk', 4.99, '💧']] },
  frozen: { name: 'Frozen', emoji: '🧊', color: '#79c7ef', items: [
    ['Ice Cream', 5.99, '🍨'], ['Frozen Pizza', 6.49, '🍕'], ['Frozen Peas', 2.29, '🫛'], ['Waffles', 3.79, '🧇'], ['Fish Sticks', 5.49, '🐟'], ['Dumplings', 7.99, '🥟'], ['Popsicles', 4.49, '🍧']] },
  beer: { name: 'Beer & Wine', emoji: '🍷', color: '#8e2f4f', items: [
    ['IPA 6-pack', 11.99, '🍺'], ['Lager 12-pack', 15.99, '🍺'], ['Red Wine', 13.99, '🍷'], ['White Wine', 12.49, '🥂'], ['Hard Cider', 9.99, '🍏'], ['Prosecco', 14.99, '🍾']] },
  deli: { name: 'Deli & Meat', emoji: '🥩', color: '#c8564b', items: [
    ['Sliced Turkey', 8.99, '🦃'], ['Black Forest Ham', 7.99, '🍖'], ['Chicken Breast', 9.49, '🍗'], ['Ground Beef', 7.49, '🥩'], ['Salmon Fillet', 12.99, '🐟'],
    ['Rotisserie Chicken', 7.99, '🍗'], ['Italian Sausage', 6.49, '🌭'], ['Provolone (sliced)', 6.99, '🧀']] },
  bakery: { name: 'Bakery', emoji: '🥖', color: '#d79b52', items: [
    ['Baguette', 2.99, '🥖'], ['Croissants 4pk', 5.49, '🥐'], ['Sourdough Loaf', 5.99, '🍞'], ['Blueberry Muffins', 4.99, '🧁'], ['Bagels 6pk', 4.49, '🥯'], ['Glazed Donuts', 5.99, '🍩'], ['Birthday Cake', 18.99, '🎂'], ['Pretzel', 1.99, '🥨']] },
  pantry: { name: 'Pasta & Rice', emoji: '🍝', color: '#e3c35c', items: [
    ['Spaghetti', 1.79, '🍝'], ['Penne', 1.79, '🍝'], ['Jasmine Rice', 6.99, '🍚'], ['Marinara Sauce', 3.99, '🥫'], ['Olive Oil', 9.99, '🫒'], ['Ramen 6pk', 3.49, '🍜'], ['Tortillas', 3.29, '🌮']] },
  canned: { name: 'Canned & Soup', emoji: '🥫', color: '#c0392b', items: [
    ['Black Beans', 1.29, '🥫'], ['Chicken Noodle Soup', 2.49, '🥫'], ['Tuna', 1.99, '🐟'], ['Diced Tomatoes', 1.49, '🍅'], ['Chickpeas', 1.29, '🥫'], ['Coconut Milk', 2.29, '🥥']] },
  breakfast: { name: 'Cereal & Coffee', emoji: '🥣', color: '#d9773a', items: [
    ['Corn Flakes', 4.29, '🥣'], ['Granola', 5.99, '🥣'], ['Oatmeal', 3.99, '🥣'], ['Ground Coffee', 9.49, '☕'], ['Green Tea', 4.49, '🍵'], ['Maple Syrup', 8.99, '🍁'], ['Pancake Mix', 3.49, '🥞']] },
  baking: { name: 'Baking & Spreads', emoji: '🍯', color: '#b9773a', items: [
    ['Flour', 3.99, '🌾'], ['Sugar', 3.49, '🍬'], ['Peanut Butter', 4.79, '🥜'], ['Honey', 6.99, '🍯'], ['Strawberry Jam', 3.99, '🍓'], ['Chocolate Chips', 3.79, '🍫'], ['Salt', 1.29, '🧂']] },
  snacks: { name: 'Chips & Snacks', emoji: '🍿', color: '#f2c12e', items: [
    ['Potato Chips', 4.29, '🥔'], ['Tortilla Chips', 3.99, '🌽'], ['Popcorn', 3.49, '🍿'], ['Mixed Nuts', 7.99, '🥜'], ['Pretzels', 3.29, '🥨'], ['Salsa', 4.49, '🌶️'], ['Crackers', 3.79, '🍘']] },
  candy: { name: 'Candy & Cookies', emoji: '🍫', color: '#8a4b2a', items: [
    ['Dark Chocolate', 2.99, '🍫'], ['Gummy Bears', 2.49, '🧸'], ['Choc Chip Cookies', 3.99, '🍪'], ['Lollipops', 1.49, '🍭'], ['Candy Bar', 1.29, '🍫'], ['Mints', 1.99, '🍬']] },
  household: { name: 'Household', emoji: '🧻', color: '#5b8bd9', items: [
    ['Toilet Paper 12pk', 9.99, '🧻'], ['Paper Towels', 7.49, '🧻'], ['Laundry Detergent', 12.99, '🧴'], ['Dish Soap', 3.49, '🧽'], ['Trash Bags', 8.99, '🗑️'], ['Sponges', 2.99, '🧽'], ['Light Bulbs', 6.99, '💡'], ['Batteries', 7.99, '🔋']] },
  personal: { name: 'Personal Care', emoji: '🧴', color: '#9a6bd1', items: [
    ['Toothpaste', 3.99, '🪥'], ['Shampoo', 6.49, '🧴'], ['Bar Soap', 2.49, '🧼'], ['Deodorant', 4.99, '🧴'], ['Sunscreen', 9.99, '🧴'], ['Bandages', 4.29, '🩹'], ['Pain Reliever', 6.99, '💊']] },
  pet: { name: 'Pet Supplies', emoji: '🐾', color: '#4aa58f', items: [
    ['Dog Food', 14.99, '🐶'], ['Cat Food (cans)', 8.99, '🐱'], ['Cat Litter', 11.49, '🐈'], ['Dog Treats', 5.99, '🦴'], ['Bird Seed', 4.99, '🐦']] },
  baby: { name: 'Baby & Paper', emoji: '🍼', color: '#f09bb5', items: [
    ['Diapers', 24.99, '👶'], ['Baby Wipes', 4.99, '🧻'], ['Baby Food', 1.49, '🍼'], ['Formula', 29.99, '🍼'], ['Napkins', 3.49, '🧻']] },
  flowers: { name: 'Flowers', emoji: '💐', color: '#ef6aa0', items: [
    ['Tulip Bouquet', 9.99, '🌷'], ['Sunflowers', 7.99, '🌻'], ['Roses (dozen)', 19.99, '🌹'], ['Potted Herb', 4.99, '🌿']] },
};
export const CAT_KEYS = Object.keys(CATS);

// what each kind of shopper tends to buy (relative weights)
export const PERSONAS = {
  office:    { label: 'Office worker', age: [24, 58], list: [2, 7], basketP: 0.85, speed: 1.9, budget: [20, 70], hours: [[7, 9, 3], [12, 14, 4], [17, 20, 4]],
               likes: { drinks: 3, deli: 3, bakery: 3, fruit: 2, snacks: 2, dairy: 2, frozen: 2, beer: 1.5, breakfast: 1 } },
  parent:    { label: 'Parent', age: [28, 48], list: [8, 24], basketP: 0.1, speed: 1.6, budget: [60, 220], hours: [[9, 12, 3], [15, 19, 3]],
               likes: { fruit: 3, veg: 3, dairy: 3, baby: 2, bakery: 2, breakfast: 2, pantry: 2, deli: 2, frozen: 2, snacks: 2, candy: 1, household: 1.5, canned: 1.5 } },
  retiree:   { label: 'Retiree', age: [65, 89], list: [3, 10], basketP: 0.6, speed: 1.15, budget: [25, 90], hours: [[8, 12, 4], [13, 16, 2]],
               likes: { veg: 3, fruit: 3, bakery: 3, dairy: 2, canned: 2, deli: 2, breakfast: 2, pet: 1.5, flowers: 1.5, personal: 1 } },
  student:   { label: 'Student', age: [18, 25], list: [2, 8], basketP: 0.9, speed: 2.0, budget: [10, 45], hours: [[11, 14, 2], [16, 24, 3]],
               likes: { snacks: 4, drinks: 3, frozen: 3, pantry: 3, candy: 2, beer: 2, breakfast: 1.5, canned: 1.5 } },
  chef:      { label: 'Home chef', age: [26, 60], list: [8, 18], basketP: 0.3, speed: 1.6, budget: [50, 160], hours: [[10, 13, 2], [16, 19, 3]],
               likes: { veg: 4, fruit: 2, deli: 3, dairy: 2, pantry: 3, baking: 3, beer: 2, bakery: 1.5, canned: 1 } },
  teen:      { label: 'Teenager', age: [13, 17], list: [1, 4], basketP: 1, speed: 2.1, budget: [5, 20], hours: [[15, 18, 4], [12, 13, 1]],
               likes: { candy: 5, snacks: 4, drinks: 4, frozen: 2, bakery: 1 } },
  fitness:   { label: 'Fitness fan', age: [20, 45], list: [3, 9], basketP: 0.7, speed: 2.2, budget: [25, 80], hours: [[6, 9, 3], [17, 20, 3]],
               likes: { fruit: 4, veg: 4, dairy: 2, deli: 3, drinks: 2, breakfast: 2 } },
  nightowl:  { label: 'Night-shift worker', age: [22, 55], list: [2, 7], basketP: 0.9, speed: 1.8, budget: [15, 50], hours: [[21, 23, 4], [7, 8, 1]],
               likes: { drinks: 3, frozen: 3, snacks: 3, deli: 2, bakery: 1, beer: 2, personal: 1 } },
  tourist:   { label: 'Tourist', age: [20, 70], list: [1, 5], basketP: 1, speed: 1.4, budget: [10, 40], hours: [[10, 18, 2]],
               likes: { drinks: 4, snacks: 3, fruit: 2, bakery: 2, candy: 2, personal: 1.5 } },
  petowner:  { label: 'Pet parent', age: [22, 70], list: [2, 8], basketP: 0.6, speed: 1.7, budget: [25, 90], hours: [[8, 11, 2], [16, 20, 2]],
               likes: { pet: 6, household: 2, dairy: 1.5, snacks: 1, fruit: 1 } },
  builder:   { label: 'Construction worker', age: [20, 60], list: [2, 5], basketP: 1, speed: 1.9, budget: [10, 35], hours: [[6, 8, 3], [11, 13, 4]],
               likes: { deli: 4, drinks: 4, snacks: 3, bakery: 3 } },
  gig:       { label: 'Delivery-app shopper', age: [20, 45], list: [10, 20], basketP: 0, speed: 2.3, budget: [80, 250], hours: [[10, 14, 2], [16, 21, 3]],
               likes: { fruit: 2, veg: 2, dairy: 2, drinks: 2, snacks: 2, pantry: 2, household: 2, frozen: 1.5, bakery: 1.5, deli: 1, personal: 1, baby: 1 } },
  nurse:     { label: 'Nurse', age: [24, 60], list: [2, 8], basketP: 0.8, speed: 1.9, budget: [20, 70], hours: [[7, 8, 2], [19, 22, 3]],
               likes: { fruit: 2, deli: 2, drinks: 2, frozen: 2, personal: 2, bakery: 2 } },
};

export const FIRST = ['Ava','Liam','Mia','Noah','Zoe','Mateo','Aisha','Kenji','Priya','Omar','Lena','Diego','Hana','Felix','Nora','Ravi','Chloe','Malik','Ines','Theo','Yara','Lucas','Sofia','Kwame','Emma','Arjun','Ruth','Leo','Mei','Sam','Iris','Jonah','Fatima','Ezra','Grace','Hugo','Amara','Ivan','Lucia','Dev','Olga','Tariq','June','Marco','Nia','Pablo','Sana','Otis','Elif','Ben','Rosa','Kai','Ada','Jamal','Freya','Wei','Ana','Tomas','Layla','Gus','Bea','Nikolai','Tess','Hiro','Clara','Dante','Esme','Rafael','Vera','Andre'];
export const LAST = ['Okafor','Nguyen','Garcia','Kim','Patel','Rossi','Schmidt','Cohen','Silva','Haddad','Novak','Tanaka','Murphy','Ivanova','Mensah','Dubois','Larsen','Moreno','Chen','Bauer','Ali','Kowalski','Reyes','Sato','Andersen','Costa','Hughes','Lopez','Yilmaz','Byrne','Fischer','Santos','Wong','Olsen','Popescu','Abara','Jensen','Varga','Nakamura','Quinn'];

export const SKIN = ['#f7d7c4', '#f1c3a1', '#e0ac85', '#c98b61', '#a86d47', '#8a5434', '#6b3e24', '#ffe0cc'];
export const HAIR = ['#2b1d16', '#3d2a1e', '#5a3a22', '#8a5a2b', '#c48a3a', '#e3c16f', '#a33a1d', '#1a1a1a', '#d9d4cc', '#7b7b80', '#ffffff'];
export const SHIRT = ['#e85d5d', '#4f8fe6', '#55c08a', '#f5b93b', '#9b6bd6', '#ef7fb1', '#3fb7c4', '#f08a3c', '#6f7d8c', '#2f3e57', '#e2e2e2', '#c94f7c', '#7dbf4a', '#d1495b', '#00798c', '#edae49'];
export const PANTS = ['#2f3e57', '#3b3b46', '#5a4a3a', '#6a7d9a', '#1e2a3a', '#7a6248', '#4a5f3a', '#8b8b94', '#2b2b2b', '#a1887f'];
export const SHOES = ['#2a2a2a', '#f2f2f2', '#7a4a2a', '#c0392b', '#34495e'];
export const CAR_COLORS = ['#e74c3c', '#3498db', '#ecf0f1', '#2c3e50', '#95a5a6', '#27ae60', '#f39c12', '#8e44ad', '#d35400', '#16a085', '#bdc3c7', '#7f8c8d', '#c0392b', '#1abc9c', '#34495e'];

export const THOUGHTS = {
  enter: ['Let\'s get this done.', 'What did I need again?', 'Ah, nice and warm in here.', 'Hope it\'s not too busy.', 'Quick stop.'],
  browse: ['Hmm, which one?', 'Is this on sale?', 'Checking the label…', 'Ooh, new flavor!', 'Organic or regular?'],
  oos: ['Out of stock?! 😤', 'Seriously, none left?', 'I\'ll try tomorrow.', 'Empty shelf…'],
  queueLong: ['This line is taking forever.', 'Should\'ve used self-checkout.', 'Come on…', 'Every. Single. Time.'],
  happy: ['Got everything!', 'Great prices today.', 'That was easy.', 'Love this store.'],
  impulse: ['Treat yourself!', 'Can\'t resist.', 'Why not?', 'Looks delicious.'],
  closed: ['Closed? Ugh.', 'Oh, they\'re closed.', 'I\'ll come back in the morning.'],
};

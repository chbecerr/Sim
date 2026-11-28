# 🛒 FreshMart City Sim

A living, isometric, cartoon-style simulation of a neighborhood grocery store on a busy city street. It simulates every hour of the day, from the 4 AM baker to the overnight cleaner. It's a static site with plain HTML, Canvas 2D and ES modules, and no build step.

**Run it:** open `index.html` through any static web server, or publish it with GitHub Pages (see below).

## What's simulated

**The store**
- Shoppers come from a dozen personas (office workers, parents with kids, retirees, students, home chefs, teens, night-shift nurses, delivery-app shoppers…). Each has a name, age, budget, mood, payment method and a real shopping list.
- They take a cart or basket, route through the aisles with A* pathfinding, browse, buy on impulse, run into neighbours, and sometimes drop a jar.
- Out-of-stock items make shoppers grumpy and ping the stock clerks.
- Checkout has three staffed lanes (lane 1 is express, ≤10 items) and three self-checkout kiosks with a shared line ("unexpected item in bagging area").
  - Shoppers pick the shortest line and switch lanes if another moves faster.
  - When lines get long, the manager opens a lane.
- Deli and bakery are served by clerks. The baker bakes fresh loaves early in the morning. Produce gets misted.
- Inventory is tracked per category on the shelves and in the back room. Supplier trucks (produce, dairy, beverages, bakery, meat, dry goods) arrive on a schedule in the back alley. Drivers wheel pallets in, and stock clerks restock the shelves.
- An 18-person staff roster runs shifts across the whole day. Staff commute in, change into uniform at the lockers, take breaks, close lanes and clock out. The night crew stocks shelves, and the cleaner mops the floor and leaves a wet trail.
- Hours are 7 AM to 11 PM, with "store closes in 15 minutes" announcements. Customers who arrive early wait outside for opening. Late arrivals find the doors locked.

**The street**
- Two-way traffic with a signal-controlled crosswalk. Cars, SUVs, vans, taxis, bikes, food-delivery scooters, police cruisers and, on warm days, an ice-cream truck.
- Cars park on the street. Their drivers walk in to shop and come back to drive off.
- Taxis drop off and pick up. Buses on routes 7 and 12 stop to let passengers off and on. A garbage truck empties the dumpsters at dawn, and a snowplow comes out when it snows.
- Pedestrians do things: commuters, joggers on the park loop, dog walkers, tourists with cameras, couples, couriers.
  - Some cross at the walk signal, sit at the café's outdoor tables, wait for buses, or sit on park benches.
  - A busker plays for tips, a hot-dog vendor sets up for lunch, and pigeons scatter when people walk by.
  - Shoppers tie their dogs up outside. A cat named Smudge lives in the alley.

**Time and weather**
- A full 24-hour clock with a real calendar (it starts on today's date at your local time).
- Sunrise and sunset change with the season. Lighting goes through golden hour and night: street lamps, lit windows, headlights, and the store glowing from inside.
- Weather changes on its own: clear, overcast, rain (umbrellas, wet ground, puddles), thunderstorms with lightning, snow that builds up, and fog. The season sets tree colours, falling leaves and seasonal displays. Manholes steam on cold days.
- Weather and season change what people buy (hot cocoa in the cold, ice cream in the heat, umbrellas in the rain, eggnog in December).

## Controls

| Action | How |
|---|---|
| Pan | Drag, or WASD / arrow keys |
| Zoom | Mouse wheel, pinch, or `+` / `-` |
| Inspect | Click a shopper, staff member, car, bus, shelf, cooler, checkout, building or prop |
| Follow selection | 📍 button or `F` |
| Random shopper | 🎲 button or `R` |
| Speed | ⏸ / 1× / 3× / 10× / 30× / 60× buttons, `Space` to pause, `1`–`5` for speeds |
| Skip to a time of day | "Skip to…" menu |
| Force the weather | Weather menu |
| Name labels | `L` |
| Cut away the walls | `C` |

At 1×, one simulated minute passes per real second.

**URL parameters**
- `?t=17:45` starts at a given time.
- `?speed=10` sets the starting speed.
- `?wx=snow` forces the weather (`clear|cloudy|rain|storm|snow|fog`).
- `?zoom=2` sets the starting zoom.

## Publishing with GitHub Pages

There are two ways to publish:

1. **GitHub Actions (included):** In **Settings → Pages**, set **Source** to **GitHub Actions**. After that, every push runs `.github/workflows/pages.yml`, which deploys the site.
2. **From a branch:** In **Settings → Pages**, choose **Deploy from a branch** and pick the branch and the `/ (root)` folder. The `.nojekyll` file makes sure the files are served exactly as they are.

## Code layout

```
index.html          page shell + HUD markup
css/style.css       HUD styling (light/dark aware)
js/config.js        layout constants + shared state
js/data.js          products, personas, names, palettes
js/world.js         tile map, fixtures, walkability, A* pathfinding
js/clock.js         calendar, sun, weather
js/store.js         inventory, checkouts, stats, roster, deliveries
js/people.js        agent base class + customers, kids, dogs
js/staff.js         staff jobs and shifts, delivery drivers, spills
js/ambient.js       pedestrians, bus stops, café, park, critters
js/traffic.js       traffic light, vehicles, parking, buses
js/draw.js          drawing primitives, people, animals, vehicles
js/scenery.js       ground tiles, fixtures, walls, buildings, props
js/render.js        camera, depth sorting, lighting, weather FX, picking
js/ui.js            stats panel, inspector, event log
js/sim.js           stepping, warm start, time skip
js/main.js          boot, loop, input
```

All graphics are drawn with code. There are no image assets.

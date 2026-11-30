# 🏙️ City Life Sim

Living, isometric, cartoon-style simulations of places in a city. Every hour of the day is simulated. Switch between the settings with the **🛒 Grocery / 🏢 Office / 🍳 Diner** toggle in the top bar.

- **🛒 FreshMart:** a neighborhood grocery store on a busy street, from the 4 AM baker to the overnight cleaner.
- **🏢 Nimbus HQ:** the 24th floor of a downtown office tower, from the first early bird to the night guard's flashlight rounds.
- **🍳 Lucky Star Diner:** a 24-hour corner diner, from the breakfast rush to the 3 AM truckers and the after-bar crowd.

It's a static site with plain HTML, Canvas 2D and ES modules, and no build step.

**Run it:** open `index.html` through any static web server, or publish it with GitHub Pages (see below). Add `?scene=office` or `?scene=diner` to the URL to open a scene directly.

## What's simulated in the grocery store

**The store**
- Shoppers come from a dozen personas (office workers, parents with kids, retirees, students, home chefs, teens, night-shift nurses, delivery-app shoppers…). Each has a name, age, budget, mood, payment method and a real shopping list.
- They take a cart or basket, route through the aisles with A* pathfinding, browse, buy on impulse, run into neighbours, and sometimes drop a jar.
- Out-of-stock items make shoppers grumpy and ping the stock clerks.
- Checkout has three staffed lanes (lane 1 is express, ≤10 items) and three self-checkout kiosks with a shared line ("unexpected item in bagging area").
  - Shoppers pick the shortest line and switch lanes if another moves faster.
  - When lines get long, the manager opens a lane.
- Deli and bakery are served by clerks. The baker bakes fresh loaves early in the morning. Produce gets misted.
- Inventory is tracked per category on the shelves and in the back room. Supplier trucks (produce, dairy, beverages, bakery, meat, dry goods) arrive on a schedule in the back alley. Drivers wheel pallets in, and stock clerks restock the shelves.
- An 21-person staff roster runs shifts across the whole day. Staff commute in, change into uniform at the lockers, take breaks, close lanes and clock out. The night crew stocks shelves, and the cleaner mops the floor and leaves a wet trail.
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

## What's simulated in the office

**People and their days**
- About 45 employees across nine departments: Platform, Web and Mobile engineering, Design, Product, Data, Sales, Marketing, and People & Finance. There are also three executives in corner offices, a receptionist, an office manager and IT support.
- Everyone has a persistent identity (name, role, desk, how much coffee they drink, how social they are) and a new plan every day:
  - whether they're in the office or working from home (hybrid attendance varies by weekday)
  - early-bird or night-owl hours
  - lunch in the kitchen, at their desk, delivered, or out of the office
  - coffee breaks
  - a calendar of meetings
- At their desks they work through real tasks ("Fixing a flaky integration test", "Closing the monthly books"), take calls, chat with colleagues, and lose energy as the day goes on. Coffee and lunch bring it back.

**The calendar**
- Every room is booked: an engineering stand-up at the whiteboard, sprint planning and design reviews, client pitches with outside visitors, 1:1s in the executive offices, interviews with nervous candidates at the huddle table, a Thursday lunch & learn, and a Friday all-hands in the lounge.
- The room screens show slides when a meeting is on, and room labels show whether each room is in use and for how long.

**The building**
- Three elevators with floor displays bring people in and take them home.
- There's a coffee machine with a line (it can run out of beans), two microwaves with a lunchtime queue, and a printer that jams (IT or the office manager fixes it, and sometimes a frustrated employee does it themselves).
- Also: phone booths, restrooms, a ping-pong table, an arcade cabinet, plants that need watering, trash bins that fill up, and parcels and lunch deliveries arriving at reception.

**Events**
- Birthday cake in the kitchen, Pizza Friday, and production deploys on Tuesdays and Thursdays that the engineers cheer.
- A dog comes in on Wednesdays and Fridays.
- Window washers in a gondola outside the glass.
- Some nights a pager alert brings the on-call engineer in at 3 AM to fix the server room.

**After hours**
- The cleaning crew vacuums the aisles, empties the bins and wipes the kitchen.
- A security guard does flashlight rounds.
- Lights switch to motion sensors after 7:30 PM.
- Weekends are nearly empty. If you open the page on a weekend, the office starts on the coming Monday.

**Outside the windows:** a downtown skyline that lights up at night, clouds drifting past at floor level, rain, snow, fog and lightning. Below the floor slab you can see the tower's own facade.

Clicking works on people (portrait, mood, energy, current task and today's calendar), desk pods (who sits where), meeting rooms (live status and bookings), elevators, the coffee machine, the printer, plants and more. The **Calendar** tab shows every booking for the day, and the **People** tab is a live staff directory.

## What's simulated in the diner

**Front of house**
- Parties arrive on foot, by bus, by taxi or by car (they park in the diner's own lot). Each party has a type: solo diners, couples, families, groups of friends, long-haul truckers, cops on break, nurses after a night shift, the late-night crowd.
- The host seats parties at booths, 4-tops, 2-tops or the counter, matching table size to party size. When the host is swamped, the "please seat yourself" sign kicks in. When every table is full, a line forms by the door, and parties give up if the wait runs too long.
- Servers juggle their tables by urgency and distance: greeting with coffee (often taking the order on the spot), running plates from the pass, grabbing pie and shakes from the front case, topping off coffee, and bussing. The check comes with the food, and guests pay up front at the register, diner-style.
- Named regulars show up on their days: Officer Diaz on the graveyard shift, Lou the night cabbie, Earl at the counter after 6 AM, Nurse Tamika, Professor Lang grading papers over pie, and the Thompsons for weekend pancakes. The servers know their usual.
- A jukebox, a gumball machine, a pie case that sells out, and a daily special on the board.

**The kitchen**
- Tickets go on the rail. Cooks work the flat-top, fryer, range and oven, plate up and ring the bell. Items have real cook times, and you can watch ticket times climb in a rush.
- A dishwasher runs the dish pit, buses tables when they pile up, scrubs pots, mops and takes out the trash. Delivery trucks drop off supplies at the back door.
- Shifts run around the clock (breakfast, mid, evening and graveyard), with a lighter crew overnight.

**Money:** sales, tips, wages (servers $8/h plus tips, cooks $20/h, dish and host $15/h), an estimated profit, the rating, average wait and ticket times, and walkouts.

Clicking works on guests (their order, party and mood), staff (role, shift, tips), tables, kitchen equipment and cars in the lot. Tabs show the floor (**Tables**), the ticket rail (**Kitchen**), the **Staff** roster and the **Log**.

## Features in every scene

- **🎬 Director mode** (`V`): the camera cuts to the most interesting thing happening (a celebrity walking in, a lost kid, a grease fire, a regular arriving) and shows a caption. It falls back to drifting between people with something on their mind. Touching the controls pauses it for a while.
- **📰 Day recap**: at midnight a card sums up the day (headline numbers, stand-out people and the day's highlights). The button shows the day so far.
- **🔥 Heatmap** (`H`): a time-lapse of where people spent time today.
- **Rare events**: power outages, fire drills or a grease fire scare, celebrity visits, a lost child, surprise health or fire-marshal inspections, and more. They happen on their own every few days, and you can trigger them from the **Manage** tab.
- **Manage tab**: light management for each scene.
  - Grocery: opening hours, staffing level and price level.
  - Office: in-office policy, coffee quality, free lunch, meeting-free Wednesdays and when the lights switch to motion sensors.
  - Diner: opening hours, servers and cooks per shift, menu prices and the daily special.
  - Each choice changes how the simulation plays out, from crowds to moods to tips.
- **🔇 Sound**: procedural ambient audio (traffic, HVAC hum, chatter, rain, wind, the grill sizzling) plus small effects (register beeps, the order bell, elevator dings, the door chime, thunder). It's off until you turn it on.
- **🔗 Save & share**: the simulation is fully seeded. The share link records the seed, starting time, settings and your actions (events, setting changes, time skips, weather). Opening it rebuilds that exact day, step by step, up to the moment you shared it.

## Controls

| Action | How |
|---|---|
| Pan | Drag, or WASD / arrow keys |
| Zoom | Mouse wheel, pinch, or `+` / `-` |
| Inspect | Click a person, vehicle, shelf, desk, meeting room, elevator, building or prop |
| Follow selection | 📍 button or `F` |
| Random person | 🎲 button or `R` |
| Director mode | 🎬 button or `V` |
| Heatmap | 🔥 button or `H` |
| Sound | 🔇 button |
| Day recap | 📰 button |
| Share this exact day | 🔗 button |
| Speed | ⏸ / 1× / 3× / 10× / 30× / 60× buttons, `Space` to pause, `1`–`5` for speeds |
| Skip to a time of day | "Skip to…" menu |
| Force the weather | Weather menu |
| Name labels | `L` |
| Cut away the walls | `C` |

At 1×, one simulated minute passes per real second.

**URL parameters**
- `?scene=office` or `?scene=diner` opens that scene instead of the grocery store.
- `?seed=12345` fixes the random seed, so the same day plays out every time.
- `?t=17:45` starts at a given time.
- `?speed=10` sets the starting speed.
- `?wx=snow` forces the weather (`clear|cloudy|rain|storm|snow|fog`).
- `?zoom=2` sets the starting zoom.

## Publishing with GitHub Pages

The site is published from a branch: **Settings → Pages → Deploy from a branch**, using the `/ (root)` folder. The `.nojekyll` file makes sure the files are served exactly as they are. There's no build step, so every push goes live within a minute or so.

## Code layout

```
index.html          page shell + HUD markup
js/main.js          boot, loop, input, scene switching (shared)
js/grocery.js       grocery scene entry point
js/office/          office scene: layout, sim, art, render, ui, extras, scene
js/diner/           diner scene: layout, art, sim, ui, state, scene
js/grocery-extras.js  grocery settings, rare events, recap
js/features.js      director, heatmap, recap card, manage tab, share/replay
js/sound.js         procedural WebAudio ambience and effects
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
```

All graphics are drawn with code. There are no image assets.

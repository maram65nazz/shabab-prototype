/** Immutable-by-convention demonstration catalogue. No network or persistence here.
 * TODO(BACKEND-INTEGRATION): supply these records through a server-owned catalogue service.
 * Keep stable ids, category ids, image paths, JOD hourly prices and opening hours.
 */
(function () {
  const IMG = "assets/images/";

  const categories = [
    { id: "football", name: "Football", image: IMG + "football-pitch-e.jpg", hint: "5, 7 and 11-a-side" },
    { id: "basketball", name: "Basketball", image: IMG + "basketball-court-outdoor.jpg", hint: "Indoor and outdoor" },
    { id: "padel", name: "Padel", image: IMG + "padel-court-1.jpg", hint: "Glass-walled courts" },
    { id: "tennis", name: "Tennis", image: IMG + "tennis-court-clay.jpg", hint: "Clay and hard courts" },
    { id: "meeting", name: "Meeting rooms", image: IMG + "meeting-room-city.jpg", hint: "4 to 14 seats" },
    { id: "study", name: "Study rooms", image: IMG + "study-library.jpg", hint: "Quiet, bookable desks" },
    { id: "coworking", name: "Coworking", image: IMG + "coworking-hall.jpg", hint: "Flexible day passes" },
  ];

  const SPORT_HOURS = [16, 23];
  const ROOM_HOURS = [8, 20];

  const facilities = [
    {
      id: "football-pitch-a", name: "Football pitch A", category: "football", type: "Outdoor pitch",
      location: "Khalda", price: 35, rating: 4.9, reviews: 212, hours: SPORT_HOURS,
      tags: ["7-a-side", "Natural grass"],
      images: ["football-pitch-a.jpg", "football-pitch-e.jpg", "football-pitch-d.jpg"],
      description: "A floodlit 7-a-side pitch with freshly marked lines and full-size goals. Changing rooms and parking are a short walk from the touchline, and match balls are provided at the gate.",
      amenities: ["Floodlights until 11 PM", "Changing rooms", "Free parking", "Match balls provided"],
    },
    {
      id: "football-pitch-b", name: "Football pitch B", category: "football", type: "Full-size stadium pitch",
      location: "Sweileh", price: 45, rating: 4.7, reviews: 164, hours: SPORT_HOURS,
      tags: ["11-a-side", "Hybrid turf"],
      images: ["football-pitch-b.jpg", "football-pitch-c.jpg", "football-pitch-e.jpg"],
      description: "A full-size 11-a-side pitch with stadium lighting and spectator seating. Ideal for league fixtures, academy sessions and company tournaments.",
      amenities: ["Stadium lighting", "Spectator seating", "Referee room", "First-aid station"],
    },
    {
      id: "football-pitch-c", name: "Football pitch C", category: "football", type: "Floodlit 5-a-side",
      location: "Jubeiha", price: 28, rating: 4.6, reviews: 98, hours: SPORT_HOURS,
      tags: ["5-a-side", "Artificial turf"],
      images: ["football-pitch-f.jpg", "football-pitch-d.jpg", "football-pitch-a.jpg"],
      description: "A compact, fully enclosed 5-a-side pitch for fast evening games. Rebound fencing keeps the ball in play and the turf is replaced every season.",
      amenities: ["Rebound fencing", "Bib rental", "Water station", "Lockers"],
    },
    {
      id: "basketball-arena", name: "Arena basketball hall", category: "basketball", type: "Indoor court",
      location: "Sweifieh", price: 40, rating: 4.8, reviews: 131, hours: SPORT_HOURS,
      tags: ["Full court", "Hardwood"],
      images: ["basketball-hall-indoor.jpg", "basketball-hoop-arena.jpg", "basketball-court-outdoor.jpg"],
      description: "A climate-controlled hall with a sprung hardwood floor, glass backboards and an electronic scoreboard. Bookable as a full court or split into two half courts.",
      amenities: ["Air conditioning", "Electronic scoreboard", "Changing rooms", "Seating for 120"],
    },
    {
      id: "basketball-court-1", name: "City basketball court", category: "basketball", type: "Outdoor court",
      location: "Abdoun", price: 20, rating: 4.5, reviews: 76, hours: SPORT_HOURS,
      tags: ["Half court", "Acrylic surface"],
      images: ["basketball-court-outdoor.jpg", "basketball-hoop-arena.jpg", "basketball-hall-indoor.jpg"],
      description: "An outdoor court with a cushioned acrylic surface and adjustable hoops. Lit for evening play and suited to pick-up games and training drills.",
      amenities: ["Evening lighting", "Adjustable hoops", "Bench seating", "Ball rental"],
    },
    {
      id: "padel-court-2", name: "Padel court 2", category: "padel", type: "Indoor court",
      location: "Khalda", price: 30, rating: 4.7, reviews: 143, hours: SPORT_HOURS,
      tags: ["Doubles", "Panoramic glass"],
      images: ["padel-court-2.jpg", "padel-court-1.jpg", "hero-padel-court-indoor.jpg"],
      description: "An indoor panoramic padel court with tempered glass walls and blue competition turf. Rackets and balls can be added at check-in.",
      amenities: ["Racket rental", "Climate controlled", "Pro shop", "Café on site"],
    },
    {
      id: "padel-court-1", name: "Padel court 1", category: "padel", type: "Outdoor court",
      location: "Dabouq", price: 26, rating: 4.4, reviews: 59, hours: SPORT_HOURS,
      tags: ["Doubles", "Floodlit"],
      images: ["padel-court-1.jpg", "padel-court-2.jpg"],
      description: "An open-air padel court with floodlights and a covered rest area. A relaxed setting for social doubles and coaching sessions.",
      amenities: ["Floodlights", "Covered rest area", "Coaching on request", "Parking"],
    },
    {
      id: "tennis-court-clay", name: "Clay tennis court", category: "tennis", type: "Outdoor court",
      location: "Abdoun", price: 25, rating: 4.3, reviews: 48, hours: SPORT_HOURS,
      tags: ["Singles & doubles", "Clay"],
      images: ["tennis-court-clay.jpg"],
      description: "A well-kept clay court with a slower bounce that rewards long rallies. The surface is watered and brushed before every booking.",
      amenities: ["Court maintenance", "Ball machine", "Shaded seating", "Changing rooms"],
    },
    {
      id: "study-room-3", name: "Study room 3", category: "study", type: "Quiet indoor room",
      location: "Al-Yadudah", price: 6, rating: 4.8, reviews: 187, hours: ROOM_HOURS,
      tags: ["6 seats", "Whiteboard"],
      images: ["study-room-bright.jpg", "study-library.jpg", "lounge-room.jpg"],
      description: "A bright, quiet room for group study and revision, five minutes from campus. Large windows, a whiteboard wall and fast Wi-Fi keep long sessions comfortable.",
      amenities: ["Fast Wi-Fi", "Whiteboard wall", "Power at every seat", "Silent floor"],
    },
    {
      id: "boardroom-shmeisani", name: "Executive boardroom", category: "meeting", type: "Meeting room · 14 seats",
      location: "Shmeisani", price: 25, rating: 4.6, reviews: 92, hours: ROOM_HOURS,
      tags: ["14 seats", "Video conferencing"],
      images: ["meeting-room-boardroom.jpg", "meeting-room-city.jpg", "lounge-room.jpg"],
      description: "A formal boardroom with a single long table, ergonomic chairs and a 75-inch display. Suited to board meetings, client presentations and interviews.",
      amenities: ["75-inch display", "Video conferencing", "Coffee service", "Reception desk"],
    },
    {
      id: "meeting-room-abdali", name: "Skyline meeting room", category: "meeting", type: "Meeting room · 8 seats",
      location: "Abdali", price: 18, rating: 4.5, reviews: 67, hours: ROOM_HOURS,
      tags: ["8 seats", "City view"],
      images: ["meeting-room-city.jpg", "meeting-room-boardroom.jpg"],
      description: "An eight-seat room with floor-to-ceiling windows over the city. Ideal for workshops, team planning and small client meetings.",
      amenities: ["Wireless screen sharing", "Natural light", "Whiteboard", "Tea and coffee"],
    },
    {
      id: "coworking-abdali", name: "Open coworking hall", category: "coworking", type: "Coworking space",
      location: "Abdali", price: 8, rating: 4.4, reviews: 154, hours: ROOM_HOURS,
      tags: ["Hot desk", "Day pass"],
      images: ["coworking-hall.jpg", "lounge-room.jpg", "study-room-bright.jpg"],
      description: "A lively shared workspace with long communal desks, phone booths and a lounge. Book a desk by the hour or for the whole day.",
      amenities: ["Phone booths", "Printing", "Lounge area", "Lockers"],
    },
  ];

  // Complete each local image path and collect each neighbourhood only once.
  // These loops prepare the same records; they do not change prices or opening hours.
  const locations = [];
  for (let i = 0; i < facilities.length; i++) {
    const facility = facilities[i];
    for (let j = 0; j < facility.images.length; j++) {
      facility.images[j] = IMG + facility.images[j];
    }
    if (!locations.includes(facility.location)) locations.push(facility.location);
  }
  locations.sort();

  window.ShababCatalogue = { categories, facilities, locations };
})();

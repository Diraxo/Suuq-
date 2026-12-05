// Shared option lists reused across data/categoryFields.ts wherever a field
// has a known, finite set of values — so the seller picks instead of typing,
// and every category using e.g. "Color" offers the exact same list.

export const COLORS = [
  'Black',
  'White',
  'Blue',
  'Silver',
  'Gray',
  'Red',
  'Green',
  'Gold',
  'Purple',
  'Pink',
  'Brown',
  'Orange',
  'Yellow',
  'Beige',
  'Navy',
];

export const LAPTOP_SCREEN_SIZES = ['11"', '12"', '13"', '14"', '15"', '15.6"', '16"', '17"+'];
export const TABLET_SCREEN_SIZES = ['7"', '8"', '8.3"', '9"', '10"', '11"', '12"', '13"+'];
export const DESKTOP_SCREEN_SIZES = ['No screen included', '19"', '21.5"', '22"', '24"', '27"', '32"+'];
export const MONITOR_SIZES = ['19"', '22"', '24"', '27"', '32"', '34"+'];
export const TV_SCREEN_SIZES = ['24"', '32"', '40"', '43"', '50"', '55"', '65"', '75"+'];

export const STORAGE_OPTIONS = ['32GB', '64GB', '128GB', '256GB', '512GB', '1TB+'];
export const RAM_OPTIONS = ['2GB', '3GB', '4GB', '6GB', '8GB', '12GB', '16GB', '32GB+'];

// Laptops, desktops and parts: bigger memory/storage than phones (Apple sells 18/24/36/48/96 GB laptops and up to 8 TB drives).
export const COMPUTER_RAM = ['4GB', '8GB', '12GB', '16GB', '18GB', '24GB', '32GB', '36GB', '48GB', '64GB', '96GB', '128GB+'];
export const COMPUTER_STORAGE = ['128GB', '256GB', '512GB', '1TB', '2TB', '4TB', '8TB'];
export const STORAGE_TYPES = ['SSD', 'HDD', 'SSD + HDD', 'eMMC'];
export const COMPUTER_OS = ['Windows 11', 'Windows 10', 'macOS', 'ChromeOS', 'Linux', 'No OS'];
// Processor families, newest generation last within each maker. Chip NAMES are the same in every language.
export const COMPUTER_PROCESSORS = [
  'Intel Celeron', 'Intel Pentium', 'Intel Core i3', 'Intel Core i5', 'Intel Core i7', 'Intel Core i9',
  'Intel Core 5', 'Intel Core 7', 'Intel Core Ultra 5', 'Intel Core Ultra 7', 'Intel Core Ultra 9',
  'AMD Athlon', 'AMD Ryzen 3', 'AMD Ryzen 5', 'AMD Ryzen 7', 'AMD Ryzen 9', 'AMD Ryzen AI 5', 'AMD Ryzen AI 7', 'AMD Ryzen AI 9', 'AMD Ryzen AI Max',
  'Snapdragon X', 'Snapdragon X Plus', 'Snapdragon X Elite',
  'Apple A18 Pro', 'Apple M1', 'Apple M1 Pro', 'Apple M1 Max', 'Apple M1 Ultra', 'Apple M2', 'Apple M2 Pro', 'Apple M2 Max', 'Apple M2 Ultra',
  'Apple M3', 'Apple M3 Pro', 'Apple M3 Max', 'Apple M3 Ultra', 'Apple M4', 'Apple M4 Pro', 'Apple M4 Max',
  'Apple M5', 'Apple M5 Pro', 'Apple M5 Max', 'Apple M6',
  'Other',
];
export const COMPUTER_GRAPHICS = [
  'Integrated graphics', 'Intel Arc', 'NVIDIA GeForce MX', 'NVIDIA GeForce GTX', 'NVIDIA GeForce RTX 20 series', 'NVIDIA GeForce RTX 30 series',
  'NVIDIA GeForce RTX 40 series', 'NVIDIA GeForce RTX 50 series', 'NVIDIA RTX Pro / Quadro', 'AMD Radeon (dedicated)',
];
export const KEYBOARD_LAYOUTS = ['English (QWERTY)', 'Arabic + English', 'Other layout'];

export const BEDROOMS = ['1', '2', '3', '4', '5+'];
export const BATHROOMS = ['1', '2', '3', '4+'];
export const SEATS = ['2', '4', '5', '7', '8+'];

export const TRANSMISSION_OPTIONS = ['Automatic', 'Manual'];
export const FUEL_OPTIONS = ['Petrol', 'Diesel', 'Hybrid', 'Electric'];

export const YES_NO = ['Yes', 'No'];

export const ENGINE_SIZE_OPTIONS = ['1.0L', '1.2L', '1.5L', '1.8L', '2.0L', '2.5L', '3.0L', '4.0L', '5.0L', 'Other'];
export const REGISTRATION_OPTIONS = ['Registered', 'Not Registered', 'In Process'];

// Utilities (electricity, water) are often unknown to the person listing —
// "Not sure" is a real answer, never a reason to block publishing.
export const AVAILABILITY_OPTIONS = ['Available', 'Not available', 'Not sure'];
export const YES_NO_NOT_SURE = ['Yes', 'No', 'Not sure'];

// How often the rent is charged — the amount itself is the listing price.
export const RENT_PERIODS = ['Per month', 'Per week', 'Per day', 'Per year'];
// Nightly is the normal way to rent a guest house or villa.
export const STAY_PERIODS = ['Per night', 'Per week', 'Per month'];
export const PROPERTY_OFFERS = ['For sale', 'For rent'];
// What a home rental includes. In the region many people rent out one room of the house they live in, so that is its own choice.
export const RENTAL_KINDS = ['Furnished home', 'Empty home', 'One room only'];
export const PROPERTY_AVAILABILITY = ['Available now', 'Available soon'];
export const LEASE_TERMS = ['Monthly', '6 months', 'Yearly'];
export const PACKAGING_OPTIONS = ['Sealed / packaged', 'Opened', 'Loose / bulk'];

// ───────── Pick-lists added with the marketplace category expansion ─────────
// Every list ends in 'Other' (or an equivalent) so a seller is never stuck without a fitting choice; the description holds the rest.

export const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', 'Free size', 'Other'];
// Trouser / jeans waist sizes sit next to the letter sizes so one list serves every clothing type.
export const CLOTHING_SIZES_WITH_WAIST = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '28', '30', '32', '34', '36', '38', '40', '42', '44', 'Free size', 'Other'];
export const KIDS_CLOTHING_SIZES = ['0-3 months', '3-6 months', '6-12 months', '1-2 years', '2-3 years', '3-4 years', '4-5 years', '5-6 years', '7-8 years', '9-10 years', '11-12 years', '13-14 years', 'Other'];
export const SHOE_SIZES = ['18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47', '48', 'Other'];
export const FABRIC_MATERIALS = ['Cotton', 'Polyester', 'Linen', 'Wool', 'Silk', 'Denim', 'Leather', 'Chiffon', 'Satin', 'Nylon', 'Velvet', 'Lace', 'Mixed / Blend', 'Other'];
export const WHO_FOR = ['Men', 'Women', 'Kids', 'Unisex'];
export const MATERIAL_LEATHER_ETC = ['Genuine leather', 'Synthetic leather', 'Fabric', 'Canvas', 'Metal', 'Plastic', 'Other'];

export const FURNITURE_MATERIALS = ['Wood', 'MDF / Board', 'Metal', 'Glass', 'Plastic', 'Leather', 'Fabric', 'Rattan / Wicker', 'Marble / Stone', 'Other'];

// Typical capacities, in the units the shops themselves use.
export const FRIDGE_CAPACITIES = ['Under 100 L', '100–200 L', '200–300 L', '300–400 L', '400–600 L', '600 L+'];
export const WASHER_CAPACITIES = ['5 kg', '6 kg', '7 kg', '8 kg', '9 kg', '10 kg', '12 kg+'];
export const AC_CAPACITIES = ['9,000 BTU (0.75 ton)', '12,000 BTU (1 ton)', '18,000 BTU (1.5 ton)', '24,000 BTU (2 ton)', '36,000 BTU+ (3 ton +)'];
export const WATER_VOLUMES = ['Under 100 L', '100–300 L', '500 L', '1,000 L', '2,000 L', '3,000–5,000 L', '10,000 L+'];
export const TANK_SIZES = ['Under 100 L', '100–300 L', '500 L', '1,000 L', '2,000 L', '3,000–5,000 L', '10,000 L+', 'Not a tank'];
export const GENERATOR_OUTPUTS = ['Under 1 kVA', '1–3 kVA', '3–5 kVA', '5–10 kVA', '10–20 kVA', '20–50 kVA', '50–100 kVA', '100–250 kVA', '250 kVA+'];
export const BULB_WATTAGES = ['3–5 W', '7–9 W', '10–15 W', '18–25 W', '30–50 W', '60–100 W', '100 W+'];
export const COLOR_TEMPERATURES = ['Warm white', 'Cool white', 'Daylight', 'RGB / Colour changing', 'Mixed'];
export const WIRE_SIZES = ['0.75 mm²', '1 mm²', '1.5 mm²', '2.5 mm²', '4 mm²', '6 mm²', '10 mm²', '16 mm² +', 'Other'];
export const AMP_RATINGS = ['6 A', '10 A', '16 A', '20 A', '25 A', '32 A', '40 A', '63 A', '100 A+', 'Other'];
export const VOLTAGE_CHOICES = ['12 V', '24 V', '48 V', '110 V', '220 V', '380 V (3-phase)', 'Other'];
export const PIPE_SIZES = ['½"', '¾"', '1"', '1¼"', '1½"', '2"', '3"', '4"', '6"+', 'Other'];
export const TILE_SIZES = ['20 × 20 cm', '30 × 30 cm', '40 × 40 cm', '50 × 50 cm', '60 × 60 cm', '80 × 80 cm', '60 × 120 cm', 'Other'];
export const PAINT_SIZES = ['1 L', '4 L', '5 L', '10 L', '18–20 L', 'Other'];
export const DOOR_SIZES = ['Standard 80 × 200 cm', '90 × 210 cm', '100 × 210 cm', 'Double door', 'Custom size', 'Other'];
export const WINDOW_SIZES = ['Small (up to 1 × 1 m)', 'Medium (1.2 × 1.2 m)', 'Large (1.5 × 1.5 m)', 'Extra large', 'Custom size', 'Other'];
export const LADDER_HEIGHTS = ['Up to 2 m', '2–3 m', '3–5 m', '5–8 m', '8 m+'];
export const BULK_UNITS = ['Piece', 'Box', 'Carton', 'Bag', 'Roll', 'Meter', 'Square meter', 'kg', 'Ton', 'Liter', 'Set', 'Pack'];
export const HORSEPOWER_RANGES = ['Under 40 HP', '40–60 HP', '60–80 HP', '80–100 HP', '100 HP+'];
export const AGE_ANIMALS = ['Under 6 months', '6–12 months', '1–2 years', '2–4 years', '4+ years'];
export const AGE_RANGES_KIDS = ['0–6 months', '6–12 months', '1–2 years', '2–4 years', '4–6 years', '6–9 years', '9+ years', 'All ages'];
export const BEAUTY_VOLUMES = ['10 ml', '30 ml', '50 ml', '75 ml', '100 ml', '150 ml', '200 ml', '250 ml', '500 ml+', 'Other'];
export const DRINK_VOLUMES = ['250 ml', '330 ml', '500 ml', '1 L', '1.5 L', '2 L', '5 L', 'Other'];
export const LANGUAGES = ['Somali', 'English', 'Amharic', 'Arabic', 'Oromo', 'Other'];
export const SUBJECTS = ['Mathematics', 'English', 'Somali', 'Amharic', 'Arabic', 'Science', 'Physics', 'Chemistry', 'Biology', 'Social Studies', 'Geography', 'History', 'Civics', 'ICT / Computer', 'Business / Economics', 'Medicine / Health', 'Engineering', 'Law', 'Islamic Studies', 'Other'];
export const GRADE_LEVELS = ['KG / Pre-school', 'Grade 1–4', 'Grade 5–8', 'Grade 9–10', 'Grade 11–12', 'College / University', 'Adult / Professional', 'All levels'];
export const TIRE_SIZES = ['12"', '13"', '14"', '15"', '16"', '17"', '18"', '19"', '20"', '22"+', 'Other'];
export const BATTERY_VOLTS = ['6 V', '12 V', '24 V', '48 V'];
export const BATTERY_AH = ['Under 35 Ah', '35–60 Ah', '60–100 Ah', '100–150 Ah', '150–220 Ah', '220 Ah+'];
export const LUMEN_RANGES = ['Under 2,000 lumens', '2,000–3,500 lumens', '3,500–5,000 lumens', '5,000+ lumens'];
export const STORAGE_CAPACITIES = ['8GB', '16GB', '32GB', '64GB', '128GB', '256GB', '512GB', '1TB', '2TB', '4TB', '8TB+'];
export const USER_WEIGHT_LIMITS = ['100 kg', '120 kg', '150 kg', '180 kg', '200 kg+'];
export const WEIGHT_CHOICES = ['1–5 kg', '5–10 kg', '10–20 kg', '20–50 kg', '50 kg+', 'Set of weights'];
export const SCREEN_CONNECT = ['Wi-Fi', 'Bluetooth', 'Wi-Fi + Bluetooth', 'Cellular (SIM)'];
export const COMPAT_PHONE_BRANDS = ['Universal', 'Apple / iPhone', 'Samsung', 'Tecno', 'Infinix', 'Xiaomi', 'Huawei', 'Oppo', 'Vivo', 'Itel', 'Realme', 'Nokia', 'Other'];
export const COMPAT_VEHICLE_BRANDS = ['Universal', 'Toyota', 'Suzuki', 'Nissan', 'Hyundai', 'Kia', 'Honda', 'Mitsubishi', 'Mazda', 'Isuzu', 'Hino', 'Mercedes-Benz', 'BMW', 'Volkswagen', 'Ford', 'Land Rover', 'Peugeot', 'Bajaj', 'TVS', 'Other'];

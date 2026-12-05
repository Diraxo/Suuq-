import {
  COLORS,
  LAPTOP_SCREEN_SIZES,
  TABLET_SCREEN_SIZES,
  DESKTOP_SCREEN_SIZES,
  MONITOR_SIZES,
  TV_SCREEN_SIZES,
  STORAGE_OPTIONS,
  RAM_OPTIONS,
  COMPUTER_RAM,
  COMPUTER_STORAGE,
  STORAGE_TYPES,
  COMPUTER_OS,
  COMPUTER_PROCESSORS,
  COMPUTER_GRAPHICS,
  KEYBOARD_LAYOUTS,
  BEDROOMS,
  BATHROOMS,
  REGISTRATION_OPTIONS,
  AVAILABILITY_OPTIONS,
  YES_NO_NOT_SURE,
  RENT_PERIODS,
  STAY_PERIODS,
  PROPERTY_OFFERS,
  RENTAL_KINDS,
  PROPERTY_AVAILABILITY,
  LEASE_TERMS,
  PACKAGING_OPTIONS,
  CLOTHING_SIZES,
  CLOTHING_SIZES_WITH_WAIST,
  KIDS_CLOTHING_SIZES,
  SHOE_SIZES,
  FABRIC_MATERIALS,
  WHO_FOR,
  MATERIAL_LEATHER_ETC,
  FURNITURE_MATERIALS,
  FRIDGE_CAPACITIES,
  WASHER_CAPACITIES,
  AC_CAPACITIES,
  TANK_SIZES,
  GENERATOR_OUTPUTS,
  BULB_WATTAGES,
  COLOR_TEMPERATURES,
  WIRE_SIZES,
  AMP_RATINGS,
  VOLTAGE_CHOICES,
  PIPE_SIZES,
  TILE_SIZES,
  PAINT_SIZES,
  DOOR_SIZES,
  WINDOW_SIZES,
  LADDER_HEIGHTS,
  HORSEPOWER_RANGES,
  AGE_ANIMALS,
  AGE_RANGES_KIDS,
  BEAUTY_VOLUMES,
  DRINK_VOLUMES,
  LANGUAGES,
  SUBJECTS,
  GRADE_LEVELS,
  TIRE_SIZES,
  BATTERY_VOLTS,
  BATTERY_AH,
  LUMEN_RANGES,
  STORAGE_CAPACITIES,
  USER_WEIGHT_LIMITS,
  WEIGHT_CHOICES,
  SCREEN_CONNECT,
  COMPAT_PHONE_BRANDS,
  COMPAT_VEHICLE_BRANDS,
} from './fieldOptions';
import { CATALOG_SCOPES, FieldCatalog } from './brandCatalog';
import { buildServiceFields, SERVICE_SUBCATEGORIES } from './serviceConfig';

export type CategoryField = {
  key: string;
  label: string;
  /** 'multi' lets several options be ticked; the answer is stored as one text value, "A, B" (see parseMulti in serviceConfig). */
  type: 'text' | 'select' | 'year' | 'multi';
  options?: string[];
  /** Select fields: 'dropdown' for a long list (times), 'radio' for a strictly either/or choice (how a service is priced). Default is choice chips. */
  control?: 'dropdown' | 'radio';
  /** 'price': asked on the price step beside the amount instead of on the details step. */
  step?: 'price';
  /** Heading the field is grouped under on the form (services). */
  section?: 'provider' | 'service' | 'availability' | 'pricing';
  /** Values saved by older versions of this form: still accepted when editing, but no longer offered as choices. */
  legacyOptions?: string[];
  /** Stored value → English text shown for it, for fields whose raw value reads badly on its own (gears "1" → "Single speed"). The stored value never changes; only this field's display does. Looked up by fieldOptionText (sellText). */
  optionLabels?: Record<string, string>;
  /** Old stored value → the current option that means exactly the same thing. Applied when a listing is opened for editing (normalizeLegacyValues), so the seller keeps the answer and the database never sees the old spelling again. */
  legacyAliases?: Record<string, string>;
  required?: boolean;
  /** Required when a NEW listing is created, optional when an existing listing is edited — so adding a question never blocks editing a listing that predates it. */
  requiredForNew?: boolean;
  /** English example shown greyed-out inside an empty text field (without the "e.g." prefix). Filled in from fieldExamples by getCategoryFields. */
  placeholder?: string;
  /** English helper line under the field, e.g. "Optional — leave blank if you are not sure." */
  hint?: string;
  /** Text fields only: longest accepted value (defaults to ATTRIBUTE_TEXT_MAX_LENGTH). */
  maxLength?: number;
  /** Only ask this when another field of the same category has one of these values (e.g. rent period only when the property is for rent). A hidden field is neither validated nor published. */
  showIf?: { key: string; equals: string[] };
  /** Brand / model fields: offered as a searchable picker backed by data/brandCatalog.ts. The stored value is still plain text, so an unlisted brand or model can always be typed and old listings stay valid. */
  catalog?: FieldCatalog;
};

// Questions every residential rental/sale form shares. Exact address and
// landmark are free text on purpose: many places in the region have no street
// names, so nothing here requires one (and no GPS is ever requested for it).
const ADDRESS_FIELD: CategoryField = { key: 'address', label: 'Address / exact location', type: 'text', maxLength: 150, requiredForNew: true };
const LANDMARK_FIELD: CategoryField = { key: 'landmark', label: 'Directions / nearby landmark', type: 'text', maxLength: 200 };
const NEIGHBORHOOD_FIELD: CategoryField = { key: 'neighborhood', label: 'Neighborhood / district', type: 'text' };
const ELECTRICITY_FIELD: CategoryField = { key: 'electricity', label: 'Electricity', type: 'select', options: AVAILABILITY_OPTIONS };
const WATER_FIELD: CategoryField = { key: 'water', label: 'Water', type: 'select', options: AVAILABILITY_OPTIONS };
const PARKING_FIELD: CategoryField = { key: 'parking', label: 'Parking', type: 'select', options: ['Yes', 'No'] };
const FURNISHED_FIELD: CategoryField = { key: 'furnished', label: 'Furnished', type: 'select', options: ['Furnished', 'Unfurnished', 'Partly furnished'], legacyOptions: ['Yes', 'No'] };
const AVAILABILITY_FIELD: CategoryField = { key: 'availability', label: 'Availability', type: 'select', options: PROPERTY_AVAILABILITY };
// The rent AMOUNT is the listing price (price step); this is how often it is charged.
const RENT_PERIOD_FIELD: CategoryField = { key: 'rentPeriod', label: 'Rent is paid', type: 'select', options: RENT_PERIODS, requiredForNew: true };
const WHEN_RENTED = { key: 'offer', equals: ['For rent'] };
const offerField = (): CategoryField => ({ key: 'offer', label: 'For sale or for rent', type: 'select', options: PROPERTY_OFFERS });
// Home rentals: first say WHAT is rented. Whole-place questions (bedrooms, size, parking...) are hidden for "One room only", and the
// room questions are hidden for a whole place. '' (a listing saved before this question existed) counts as a whole place so editing it
// keeps its answers.
const WHOLE_PLACE = { key: 'rentalKind', equals: ['', 'Furnished home', 'Empty home'] };
const ONE_ROOM = { key: 'rentalKind', equals: ['One room only'] };
const RENTAL_KIND_FIELD: CategoryField = {
  key: 'rentalKind',
  label: 'What are you renting out?',
  type: 'select',
  options: RENTAL_KINDS,
  requiredForNew: true,
  hint: 'Furnished includes beds and furniture. Empty is the whole place with nothing inside. One room only means you live in the home and rent out a room.',
};
const wholePlace = (f: CategoryField): CategoryField => ({ ...f, showIf: WHOLE_PLACE });
const rentPeriodWhenRented = (options: string[] = RENT_PERIODS): CategoryField => ({
  key: 'rentPeriod',
  label: 'Rent is paid',
  type: 'select',
  options,
  requiredForNew: true,
  showIf: WHEN_RENTED,
});

// A choice list. Long lists open as a dropdown sheet instead of dozens of chips; every list ends in 'Other' where the world is open-ended,
// so a seller is never stuck and never has to type.
const pick = (key: string, label: string, options: string[], extra: Partial<CategoryField> = {}): CategoryField => ({
  key,
  label,
  type: 'select',
  options,
  ...(options.length > 14 && !extra.control ? { control: 'dropdown' as const } : {}),
  ...extra,
});

// Which free-text fields are numeric (and their min/max) is defined in
// data/sellRules.ts (NUMERIC_RULES) — the single source used for the keyboard,
// the hint and the validation, on mobile and web.

// Extra fields shown on the posting form only for categories/subcategories
// where they make sense. Values are stored in postDraft's generic
// `attributes` map (and later on the published Listing), keyed by field id —
// not as dedicated draft fields, so adding another category's fields later
// doesn't require touching the store.
//
// Keys are either a bare category id ("phones") for fields shared by every
// subcategory of that category, or "category/Subcategory" ("vehicles/Bajaj")
// for a field set specific to one subcategory that replaces the category-wide
// set entirely. See getCategoryFields() below for the lookup order.
//
// Field types: 'text' is free typing (used only where no fixed list exists —
// Brand, Model, Quantity, ...); 'select' renders as choice chips from a fixed
// option list (shared lists live in fieldOptions.ts); 'year' renders a
// scrollable year picker defaulting to the current year.
export const categoryFields: Record<string, CategoryField[]> = {
  // ---- Vehicles: each vehicle type asks only for what applies to it ----
  'vehicles/Cars': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'year', label: 'Year', type: 'year', required: true },
    { key: 'mileage', label: 'Mileage (km)', type: 'text' },
    { key: 'transmission', label: 'Transmission', type: 'select', options: ['Automatic', 'Manual'] },
    { key: 'fuel', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric'] },
    { key: 'engineSize', label: 'Engine Size', type: 'text', hint: 'Optional — leave blank if you are not sure.' },
    { key: 'drivetrain', label: 'Drivetrain', type: 'select', options: ['FWD', 'RWD', '4WD', 'AWD'] },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'seats', label: 'Seats', type: 'select', options: ['2', '4', '5', '7', '8+'] },
    { key: 'registration', label: 'Registration', type: 'select', options: REGISTRATION_OPTIONS },
    { key: 'importStatus', label: 'Import Status', type: 'select', options: ['Locally used', 'Imported'] },
  ],
  'vehicles/SUVs': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'year', label: 'Year', type: 'year', required: true },
    { key: 'mileage', label: 'Mileage (km)', type: 'text' },
    { key: 'transmission', label: 'Transmission', type: 'select', options: ['Automatic', 'Manual'] },
    { key: 'fuel', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric'] },
    { key: 'engineSize', label: 'Engine Size', type: 'text', hint: 'Optional — leave blank if you are not sure.' },
    { key: 'drivetrain', label: 'Drivetrain', type: 'select', options: ['FWD', 'RWD', '4WD', 'AWD'] },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'seats', label: 'Seats', type: 'select', options: ['2', '4', '5', '7', '8+'] },
    { key: 'registration', label: 'Registration', type: 'select', options: REGISTRATION_OPTIONS },
    { key: 'importStatus', label: 'Import Status', type: 'select', options: ['Locally used', 'Imported'] },
  ],
  'vehicles/Trucks': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'year', label: 'Year', type: 'year', required: true },
    { key: 'mileage', label: 'Mileage (km)', type: 'text' },
    { key: 'transmission', label: 'Transmission', type: 'select', options: ['Automatic', 'Manual'] },
    { key: 'fuel', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel'] },
    pick('payload', 'Payload Capacity', ['Under 1 ton', '1–3 tons', '3–5 tons', '5–10 tons', '10–20 tons', '20 tons +'], { legacyOptions: ['1 ton', '2 tons', '3 tons', '4 tons', '5 tons', '7 tons', '10 tons', '15 tons', '20 tons'] }),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'registration', label: 'Registration', type: 'select', options: REGISTRATION_OPTIONS },
  ],
  'vehicles/Motorcycles': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'year', label: 'Year', type: 'year', required: true },
    { key: 'mileage', label: 'Mileage (km)', type: 'text' },
    { key: 'engineCC', label: 'Engine Size (cc)', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'registration', label: 'Registration', type: 'select', options: REGISTRATION_OPTIONS },
  ],
  'vehicles/Bajaj': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'year', label: 'Year', type: 'year', required: true },
    { key: 'mileage', label: 'Mileage (km)', type: 'text' },
    { key: 'fuel', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel', 'CNG'] },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'registration', label: 'Registration', type: 'select', options: REGISTRATION_OPTIONS },
  ],
  'vehicles/Spare Parts': [
    pick('partType', 'Part Type', ['Engine Parts', 'Brake Pads / Discs', 'Suspension / Shock Absorbers', 'Filters (Oil, Air, Fuel)', 'Clutch / Gearbox', 'Body Parts', 'Headlights / Lights', 'Radiator / Cooling', 'Exhaust', 'Electrical / Sensors', 'Belts / Chains', 'Oil / Lubricants', 'Wipers', 'Mirrors', 'Seats / Interior', 'Motorcycle / Bajaj Parts', 'Truck Parts', 'Other'], { required: true }),
    pick('compatibleBrand', 'Compatible Brand', COMPAT_VEHICLE_BRANDS),
    { key: 'compatibleModel', label: 'Compatible Model', type: 'text' },
  ],
  'vehicles/Buses': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'year', label: 'Year', type: 'year', required: true },
    { key: 'seats', label: 'Seats', type: 'select', options: ['15', '22', '30', '45+'], required: true },
    { key: 'fuel', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel'] },
    { key: 'mileage', label: 'Mileage (km)', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'registration', label: 'Registration', type: 'select', options: REGISTRATION_OPTIONS },
  ],
  'vehicles/Boats': [
    { key: 'boatType', label: 'Boat Type', type: 'select', options: ['Fishing Boat', 'Speedboat', 'Cargo Vessel', 'Other'], required: true },
    { key: 'engineType', label: 'Engine Type', type: 'select', options: ['Inboard', 'Outboard', 'None'] },
    { key: 'lengthMeters', label: 'Length (meters)', type: 'text' },
    { key: 'material', label: 'Hull Material', type: 'select', options: ['Fiberglass', 'Wood', 'Steel', 'Other'] },
  ],
  'vehicles/Pickups & Vans': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'year', label: 'Year', type: 'year', required: true },
    pick('bodyType', 'Type', ['Pickup (single cab)', 'Pickup (double cab)', 'Panel van / Cargo van', 'Minibus / Passenger van', 'Other']),
    { key: 'mileage', label: 'Mileage (km)', type: 'text' },
    { key: 'transmission', label: 'Transmission', type: 'select', options: ['Automatic', 'Manual'] },
    { key: 'fuel', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric'] },
    { key: 'drivetrain', label: 'Drivetrain', type: 'select', options: ['2WD', '4WD'] },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'registration', label: 'Registration', type: 'select', options: REGISTRATION_OPTIONS },
    { key: 'importStatus', label: 'Import Status', type: 'select', options: ['Locally used', 'Imported'] },
  ],
  'vehicles/Scooters & Electric Bikes': [
    pick('scooterType', 'Type', ['Petrol Scooter', 'Electric Scooter', 'Electric Bike (E-bike)', 'Moped'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'model', label: 'Model', type: 'text' },
    { key: 'year', label: 'Year', type: 'year' },
    pick('batteryRange', 'Range per Charge', ['Under 30 km', '30–60 km', '60–100 km', '100 km+', 'Not applicable']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'registration', label: 'Registration', type: 'select', options: REGISTRATION_OPTIONS },
  ],
  'vehicles/Tires & Wheels': [
    pick('itemType', 'Item Type', ['Tire', 'Rim / Alloy Wheel', 'Tire + Rim Set', 'Inner Tube', 'Spare Wheel', 'Wheel Nuts & Accessories', 'Other'], { required: true }),
    pick('vehicleFit', 'Fits', ['Car', 'SUV / 4x4', 'Pickup / Van', 'Truck / Bus', 'Motorcycle', 'Bajaj', 'Bicycle']),
    pick('tireSize', 'Rim Size', TIRE_SIZES),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'vehicles/Car Batteries': [
    pick('itemType', 'Item Type', ['Car Battery', 'Truck Battery', 'Motorcycle Battery', 'Deep-cycle / Solar Battery', 'Battery Charger', 'Jump Starter', 'Other'], { required: true }),
    pick('batteryVoltage', 'Voltage', BATTERY_VOLTS),
    pick('capacity', 'Capacity', BATTERY_AH),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'vehicles/Car Accessories': [
    pick('itemType', 'Item Type', ['Seat Covers', 'Floor Mats', 'Steering Cover', 'Roof Rack', 'Body Kit / Spoiler', 'Mirrors', 'Lights / Bulbs', 'Wipers', 'Sunshades', 'Phone Holder', 'Air Freshener', 'Dash Camera', 'Tow Bar', 'Other'], { required: true }),
    pick('vehicleFit', 'Fits', ['Car', 'SUV / 4x4', 'Pickup / Van', 'Truck / Bus', 'Motorcycle', 'Universal']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'vehicles/Car Electronics & Audio': [
    pick('itemType', 'Item Type', ['Car Stereo / Head Unit', 'Car Speakers', 'Amplifier', 'Subwoofer', 'Reverse Camera', 'GPS / Tracker', 'Dash Camera', 'Alarm / Central Locking', 'Car Screen / TV', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('vehicleFit', 'Fits', ['Car', 'SUV / 4x4', 'Pickup / Van', 'Truck / Bus', 'Universal']),
  ],
  'vehicles/Vehicle Maintenance Equipment': [
    pick('itemType', 'Item Type', ['Car Jack / Lift', 'Tire Changer', 'Wheel Balancer', 'Diagnostic Scanner', 'Air Compressor', 'Mechanic Tool Set', 'Battery Charger', 'Car Wash Equipment', 'Welding Machine', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('powerSource', 'Power Source', ['Electric', 'Manual', 'Hydraulic', 'Petrol', 'Diesel']),
  ],
  'vehicles/Other Vehicles': [
    pick('vehicleType', 'Vehicle Type', ['Forklift', 'Tractor', 'Golf Cart', 'Trailer', 'Caravan / Mobile Home', 'Quad Bike', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'year', label: 'Year', type: 'year' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],

  // ---- Phones: same spec fields regardless of brand ----
  phones: [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'ram', label: 'RAM', type: 'select', options: RAM_OPTIONS },
    { key: 'storage', label: 'Storage', type: 'select', options: STORAGE_OPTIONS },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'battery', label: 'Battery Health (%)', type: 'text', hint: 'Optional — only if your phone shows it.' },
    { key: 'network', label: 'Network', type: 'select', options: ['3G', '4G', '5G'] },
    { key: 'sim', label: 'SIM', type: 'select', options: ['Single SIM', 'Dual SIM', 'eSIM'] },
    { key: 'warranty', label: 'Warranty', type: 'select', options: ['None', 'Shop warranty', 'Manufacturer warranty'] },
  ],
  'phones/Accessories': [
    pick('accessoryType', 'Accessory Type', ['Phone Case / Cover', 'Screen Protector', 'Charger', 'Cable', 'Power Bank', 'Earphones / Headphones', 'Bluetooth Headset', 'Phone Holder / Stand', 'Memory Card', 'Battery', 'Phone Spare Parts', 'Selfie Stick / Tripod', 'Other'], { required: true }),
    pick('compatibleBrand', 'Compatible Brand', COMPAT_PHONE_BRANDS),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],

  // ---- Electronics: every spec is a pick-from-the-list choice; only the title and description are typed ----
  'electronics/Laptops': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'processor', label: 'Processor', type: 'select', control: 'dropdown', options: COMPUTER_PROCESSORS },
    { key: 'ram', label: 'RAM', type: 'select', options: COMPUTER_RAM, legacyOptions: ['2GB', '3GB', '6GB', '32GB+'] },
    { key: 'storage', label: 'Storage', type: 'select', options: COMPUTER_STORAGE, legacyOptions: ['32GB', '64GB', '1TB+'] },
    { key: 'storageType', label: 'Storage Type', type: 'select', options: STORAGE_TYPES },
    { key: 'screenSize', label: 'Screen Size', type: 'select', options: LAPTOP_SCREEN_SIZES },
    { key: 'graphics', label: 'Graphics', type: 'select', control: 'dropdown', options: COMPUTER_GRAPHICS },
    { key: 'os', label: 'Operating System', type: 'select', options: COMPUTER_OS },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'electronics/Desktop Computers': [
    { key: 'deviceType', label: 'Device Type', type: 'select', options: ['Tower PC', 'All-in-One', 'Mini PC', 'Gaming PC', 'Workstation'], required: true },
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text' },
    { key: 'processor', label: 'Processor', type: 'select', control: 'dropdown', options: COMPUTER_PROCESSORS },
    { key: 'ram', label: 'RAM', type: 'select', options: COMPUTER_RAM },
    { key: 'storage', label: 'Storage', type: 'select', options: COMPUTER_STORAGE },
    { key: 'storageType', label: 'Storage Type', type: 'select', options: STORAGE_TYPES },
    { key: 'graphics', label: 'Graphics', type: 'select', control: 'dropdown', options: COMPUTER_GRAPHICS },
    { key: 'screenSize', label: 'Screen Size', type: 'select', options: DESKTOP_SCREEN_SIZES },
    { key: 'os', label: 'Operating System', type: 'select', options: COMPUTER_OS },
  ],
  'electronics/Computer Accessories': [
    {
      key: 'accessoryType',
      label: 'Accessory Type',
      type: 'select',
      control: 'dropdown',
      options: [
        'Keyboard', 'Mouse', 'Keyboard & Mouse Combo', 'Monitor', 'Webcam', 'Laptop Bag', 'Laptop Stand / Cooling Pad', 'Docking Station / USB Hub',
        'External Hard Drive / SSD', 'Flash Drive', 'Memory Card', 'Cables & Adapters', 'Mouse Pad', 'Drawing Tablet', 'Projector', 'UPS / Surge Protector', 'Other',
      ],
      required: true,
    },
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'connection', label: 'Connection', type: 'select', options: ['Wired', 'Wireless (USB receiver)', 'Bluetooth', 'Wireless + Bluetooth', 'Not applicable'] },
    { key: 'keyboardType', label: 'Keyboard Type', type: 'select', options: ['Mechanical', 'Membrane', 'Scissor (laptop-style)', 'Foldable / Portable'], showIf: { key: 'accessoryType', equals: ['Keyboard', 'Keyboard & Mouse Combo'] } },
    { key: 'keyboardLayout', label: 'Keyboard Language', type: 'select', options: KEYBOARD_LAYOUTS, showIf: { key: 'accessoryType', equals: ['Keyboard', 'Keyboard & Mouse Combo'] } },
    { key: 'screenSize', label: 'Screen Size', type: 'select', options: MONITOR_SIZES, showIf: { key: 'accessoryType', equals: ['Monitor'] } },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'electronics/Computer Parts': [
    {
      key: 'partType',
      label: 'Part Type',
      type: 'select',
      control: 'dropdown',
      options: [
        'RAM (Desktop)', 'RAM (Laptop)', 'SSD', 'Hard Drive (HDD)', 'Processor (CPU)', 'Graphics Card', 'Motherboard', 'Power Supply', 'PC Case',
        'CPU Cooler / Fan', 'Laptop Screen', 'Laptop Keyboard', 'Laptop Battery', 'Laptop Charger', 'Network Card', 'Other',
      ],
      required: true,
    },
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'capacity', label: 'Capacity', type: 'select', options: ['4GB', '8GB', '16GB', '32GB', '64GB', '128GB', '256GB', '512GB', '1TB', '2TB', '4TB', '8TB+'], showIf: { key: 'partType', equals: ['RAM (Desktop)', 'RAM (Laptop)', 'SSD', 'Hard Drive (HDD)'] } },
    { key: 'ramType', label: 'Memory Type', type: 'select', options: ['DDR3', 'DDR4', 'DDR5'], showIf: { key: 'partType', equals: ['RAM (Desktop)', 'RAM (Laptop)'] } },
    {
      key: 'compatibleBrand',
      label: 'Compatible Brand',
      type: 'select',
      control: 'dropdown',
      options: ['HP', 'Dell', 'Lenovo', 'Apple', 'Asus', 'Acer', 'MSI', 'Samsung', 'Toshiba', 'Huawei', 'Microsoft', 'Universal / Any brand'],
      showIf: { key: 'partType', equals: ['Laptop Screen', 'Laptop Keyboard', 'Laptop Battery', 'Laptop Charger'] },
    },
  ],
  'electronics/TVs': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text' },
    { key: 'screenSize', label: 'Screen Size', type: 'select', options: TV_SCREEN_SIZES, required: true },
    { key: 'resolution', label: 'Resolution', type: 'select', options: ['HD', 'Full HD', '4K', '8K'] },
    { key: 'smartTv', label: 'Smart TV', type: 'select', options: ['Yes', 'No'] },
    { key: 'hdmiPorts', label: 'HDMI Ports', type: 'select', options: ['1', '2', '3', '4+'] },
  ],
  'electronics/Cameras': [
    { key: 'cameraType', label: 'Type', type: 'select', options: ['DSLR', 'Mirrorless', 'Point & Shoot', 'Action Camera', 'Drone', 'Camcorder', 'Instant Camera', '360° Camera'], required: true },
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text' },
    { key: 'resolution', label: 'Resolution (MP)', type: 'select', options: ['8', '12', '16', '20', '24', '26', '32', '33', '40', '45', '50', '61+'] },
    { key: 'included', label: 'Included', type: 'multi', options: ['Lens', 'Battery', 'Charger', 'Memory card', 'Camera bag', 'Tripod', 'Original box'] },
  ],
  'electronics/Gaming': [
    { key: 'itemType', label: 'Item Type', type: 'select', control: 'dropdown', options: ['Console', 'Controller / Gamepad', 'Game (disc / cartridge)', 'Gaming Headset', 'VR Headset', 'Handheld Console', 'Gaming Chair', 'Other'], requiredForNew: true },
    {
      key: 'platform',
      label: 'Platform',
      type: 'select',
      control: 'dropdown',
      options: [
        'PlayStation 5 Pro', 'PlayStation 5', 'PlayStation 4 Pro', 'PlayStation 4', 'PlayStation 3',
        'Xbox Series X', 'Xbox Series S', 'Xbox One X', 'Xbox One', 'Xbox 360',
        'Nintendo Switch 2', 'Nintendo Switch OLED', 'Nintendo Switch', 'Nintendo Switch Lite',
        'Steam Deck', 'ROG Ally', 'Meta Quest', 'PC', 'Retro / Other',
      ],
      legacyOptions: ['PlayStation', 'Xbox'],
    },
    { key: 'storage', label: 'Storage', type: 'select', options: ['32GB', '64GB', '128GB', '256GB', '500GB', '512GB', '825GB', '1TB', '2TB', 'Not applicable'] },
    { key: 'accessories', label: 'Included Accessories', type: 'multi', options: ['Extra controller', 'HDMI cable', 'Power cable', 'Games included', 'Headset', 'Charging dock', 'Carry case', 'Original box'] },
  ],
  'electronics/Speakers': [
    { key: 'speakerType', label: 'Speaker Type', type: 'select', options: ['Portable Bluetooth', 'Party Speaker', 'Soundbar', 'Home Theater System', 'Computer Speakers', 'Smart Speaker', 'Other'] },
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'connectivity', label: 'Connectivity', type: 'select', options: ['Bluetooth', 'Wired', 'Both'] },
    { key: 'power', label: 'Power Output', type: 'select', options: ['10 W', '20 W', '30 W', '50 W', '100 W', '200 W', '300 W+'] },
  ],
  'electronics/Audio & Microphones': [
    {
      key: 'audioType',
      label: 'Audio Type',
      type: 'select',
      control: 'dropdown',
      options: ['Microphone', 'Wireless Microphone Set', 'Headphones', 'Earbuds / Earphones', 'Headset (with mic)', 'Amplifier / Mixer', 'Studio Monitor', 'Audio Interface', 'DJ Equipment', 'Karaoke Set', 'Other'],
      required: true,
    },
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'micType', label: 'Microphone Type', type: 'select', options: ['Handheld', 'Lavalier (clip-on)', 'USB Studio', 'Condenser', 'Shotgun', 'Headset mic', 'Gaming'], showIf: { key: 'audioType', equals: ['Microphone', 'Wireless Microphone Set'] } },
    { key: 'connection', label: 'Connection', type: 'select', options: ['Wired (3.5mm)', 'Wired (USB)', 'Wired (XLR)', 'Bluetooth', 'Wireless (2.4GHz)', 'Not applicable'] },
    { key: 'noiseCancelling', label: 'Noise Cancelling', type: 'select', options: ['Yes', 'No'], showIf: { key: 'audioType', equals: ['Headphones', 'Earbuds / Earphones', 'Headset (with mic)'] } },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'electronics/Tablets': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text', required: true },
    { key: 'storage', label: 'Storage', type: 'select', options: COMPUTER_STORAGE, legacyOptions: ['32GB', '64GB', '1TB+'] },
    { key: 'ram', label: 'RAM', type: 'select', options: COMPUTER_RAM, legacyOptions: ['2GB', '3GB', '6GB', '32GB+'] },
    { key: 'screenSize', label: 'Screen Size', type: 'select', options: TABLET_SCREEN_SIZES, legacyOptions: ['12.9"+'] },
    { key: 'connectivity', label: 'Connectivity', type: 'select', options: ['Wi-Fi only', 'Wi-Fi + Cellular'] },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'electronics/Printers & Scanners': [
    { key: 'deviceType', label: 'Device Type', type: 'select', options: ['Printer', 'Scanner', 'All-in-One', 'Label / Receipt Printer', '3D Printer'], required: true },
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'printType', label: 'Print Type', type: 'select', options: ['Inkjet', 'Ink Tank', 'Laser', 'LED', 'Dot Matrix', 'Thermal'] },
    { key: 'printColor', label: 'Print Color', type: 'select', options: ['Color', 'Black & white'] },
    { key: 'connectivity', label: 'Connectivity', type: 'select', options: ['USB', 'Wi-Fi', 'Both'] },
  ],
  'electronics/Networking & Security': [
    {
      key: 'deviceType',
      label: 'Device Type',
      type: 'select',
      control: 'dropdown',
      options: ['Wi-Fi Router', 'Wi-Fi Extender / Mesh', 'Access Point', 'Modem / MiFi', 'Network Switch', 'Starlink Kit', 'CCTV Camera', 'CCTV Recorder (DVR / NVR)', 'CCTV Kit', 'Video Doorbell / Intercom', 'Network Cables & Accessories', 'Other'],
      required: true,
    },
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'wifiStandard', label: 'Wi-Fi Standard', type: 'select', options: ['Wi-Fi 4', 'Wi-Fi 5', 'Wi-Fi 6', 'Wi-Fi 6E', 'Wi-Fi 7'], showIf: { key: 'deviceType', equals: ['Wi-Fi Router', 'Wi-Fi Extender / Mesh', 'Access Point'] } },
    { key: 'cameraResolution', label: 'Camera Resolution', type: 'select', options: ['2 MP', '4 MP', '5 MP', '8 MP (4K)'], showIf: { key: 'deviceType', equals: ['CCTV Camera', 'CCTV Kit', 'Video Doorbell / Intercom'] } },
    { key: 'channels', label: 'Channels', type: 'select', options: ['4', '8', '16', '32+'], showIf: { key: 'deviceType', equals: ['CCTV Recorder (DVR / NVR)', 'CCTV Kit'] } },
    { key: 'indoorOutdoor', label: 'Indoor / Outdoor', type: 'select', options: ['Indoor', 'Outdoor', 'Both'], showIf: { key: 'deviceType', equals: ['CCTV Camera', 'CCTV Kit'] } },
  ],
  'electronics/Smart Watches & Wearables': [
    pick('deviceType', 'Device Type', ['Smart Watch', 'Fitness Band / Tracker', 'Kids Smart Watch (GPS)', 'Smart Ring', 'Smart Glasses', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text' },
    pick('connectivity', 'Connectivity', SCREEN_CONNECT),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'electronics/Projectors': [
    pick('projectorType', 'Projector Type', ['Office / Classroom', 'Home Cinema', 'Portable / Mini', 'Smart (Android)', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('resolution', 'Resolution', ['SVGA', 'XGA', 'HD (720p)', 'Full HD (1080p)', '4K']),
    pick('brightness', 'Brightness', LUMEN_RANGES),
  ],
  'electronics/Chargers, Cables & Power Banks': [
    pick('itemType', 'Item Type', ['Phone Charger', 'Fast Charger', 'Power Bank', 'USB Cable', 'Type-C Cable', 'Lightning Cable', 'Wireless Charger', 'Car Charger', 'Multi-port Adapter', 'Extension / Power Strip', 'HDMI / Video Cable', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('powerBankCapacity', 'Power Bank Capacity', ['5,000 mAh', '10,000 mAh', '20,000 mAh', '30,000 mAh+'], { showIf: { key: 'itemType', equals: ['Power Bank'] } }),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'electronics/Storage Devices': [
    pick('itemType', 'Item Type', ['USB Flash Drive', 'Memory Card', 'External Hard Drive', 'External SSD', 'NAS / Network Storage', 'Card Reader', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('capacity', 'Capacity', STORAGE_CAPACITIES),
  ],
  'electronics/Other Electronics': [
    pick('itemType', 'Item Type', ['Drone', 'E-Reader', 'Radio', 'Walkie-Talkie / Two-way Radio', 'Calculator', 'Electronic Scale', 'Smart Home Device', 'Karaoke Machine', 'Electronic Musical Instrument', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],

  // ---- Fashion: what it is, who it is for, size, colour and material are all pick-lists ----
  'fashion/Men': [
    pick('clothingType', 'Clothing Type', ['T-Shirt', 'Shirt', 'Polo Shirt', 'Trousers', 'Jeans', 'Shorts', 'Suit', 'Blazer', 'Jacket', 'Coat', 'Sweater / Hoodie', 'Tracksuit', 'Uniform', 'Other'], { requiredForNew: true }),
    pick('size', 'Size', CLOTHING_SIZES_WITH_WAIST, { required: true }),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    pick('material', 'Material', FABRIC_MATERIALS),
  ],
  'fashion/Women': [
    pick('clothingType', 'Clothing Type', ['Dress', 'Abaya', 'Skirt', 'Blouse / Top', 'T-Shirt', 'Trousers', 'Jeans', 'Jacket / Coat', 'Sweater / Hoodie', 'Jumpsuit', 'Evening / Wedding Dress', 'Uniform', 'Dirac', 'Habesha Dress', 'Other'], { requiredForNew: true }),
    pick('size', 'Size', CLOTHING_SIZES_WITH_WAIST, { required: true }),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    pick('material', 'Material', FABRIC_MATERIALS),
  ],
  'fashion/Kids': [
    pick('clothingType', 'Clothing Type', ['T-Shirt', 'Shirt', 'Dress', 'Trousers / Jeans', 'Shorts', 'Jacket / Coat', 'School Uniform', 'Pajamas', 'Traditional Clothes', 'Other'], { requiredForNew: true }),
    pick('gender', 'For', ['Boy', 'Girl', 'Unisex']),
    pick('size', 'Size', KIDS_CLOTHING_SIZES, { required: true }),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    pick('material', 'Material', FABRIC_MATERIALS),
  ],
  'fashion/Shoes': [
    pick('shoeType', 'Shoe Type', ['Sneakers', 'Formal Shoes', 'Sandals', 'Slippers / Flip-flops', 'Boots', 'Heels', 'Flats', 'Sports Shoes', 'School Shoes', 'Other'], { requiredForNew: true }),
    pick('gender', 'For', WHO_FOR),
    pick('size', 'Size (EU)', SHOE_SIZES, { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'fashion/Watches': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    pick('gender', 'For', ['Men', 'Women', 'Unisex', 'Kids']),
    { key: 'movement', label: 'Movement', type: 'select', options: ['Automatic', 'Quartz', 'Mechanical', 'Smartwatch'] },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'fashion/Bags': [
    { key: 'bagType', label: 'Bag Type', type: 'select', options: ['Handbag', 'Backpack', 'Travel Bag', 'Wallet', 'Tote Bag', 'Clutch / Purse', 'School Bag', 'Laptop Bag', 'Luggage / Suitcase', 'Duffel / Storage Bag', 'Shoulder Bag', 'Shopping Bag', 'Other'], required: true },
    pick('material', 'Material', MATERIAL_LEATHER_ETC),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'fashion/Jewelry': [
    { key: 'jewelryType', label: 'Type', type: 'select', options: ['Necklace', 'Earrings', 'Ring', 'Bracelet', 'Set', 'Bangle', 'Pendant / Chain', 'Anklet', 'Brooch', 'Wedding Set', 'Other'], required: true },
    pick('material', 'Material', ['Gold 24K', 'Gold 21K', 'Gold 18K', 'Gold plated', 'Silver', 'Platinum', 'Stainless steel', 'Pearl', 'Beads', 'Artificial / Fashion', 'Other']),
    { key: 'gender', label: 'For', type: 'select', options: ['Men', 'Women', 'Unisex'] },
  ],
  'fashion/Traditional & Islamic Clothing': [
    pick('itemType', 'Item Type', ['Hijab', 'Khimar / Jilbab', 'Abaya', 'Dirac', 'Garbasaar', 'Guntiino', 'Macawiis / Sarong', 'Jalabiya / Thobe', 'Kufi / Cap', 'Shawl / Scarf', 'Prayer Clothes', 'Habesha Kemis (Ethiopian dress)', 'Netela / Gabi', 'Shash / Turban', 'Other'], { required: true }),
    pick('gender', 'For', WHO_FOR),
    pick('size', 'Size', CLOTHING_SIZES),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    pick('material', 'Material', FABRIC_MATERIALS),
  ],
  'fashion/Sportswear': [
    pick('itemType', 'Item Type', ['Football Jersey', 'Tracksuit', 'Sports T-Shirt', 'Shorts', 'Leggings', 'Sports Bra', 'Gym Wear', 'Swimwear', 'Other'], { required: true }),
    pick('gender', 'For', WHO_FOR),
    pick('size', 'Size', CLOTHING_SIZES),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'fashion/Underwear & Sleepwear': [
    pick('itemType', 'Item Type', ['Underwear', 'Vest / Undershirt', 'Bra', 'Socks', 'Pajamas', 'Nightgown', 'Robe', 'Other'], { required: true }),
    pick('gender', 'For', WHO_FOR),
    pick('size', 'Size', CLOTHING_SIZES),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    pick('material', 'Material', FABRIC_MATERIALS),
  ],
  'fashion/Belts & Wallets': [
    pick('itemType', 'Item Type', ['Belt', 'Wallet', 'Card Holder', 'Tie', 'Cufflinks', 'Other'], { required: true }),
    pick('material', 'Material', MATERIAL_LEATHER_ETC),
    pick('gender', 'For', WHO_FOR),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'fashion/Sunglasses & Accessories': [
    pick('itemType', 'Item Type', ['Sunglasses', 'Eyeglass Frames', 'Cap / Hat', 'Scarf', 'Gloves', 'Hair Accessories', 'Umbrella', 'Other'], { required: true }),
    pick('gender', 'For', WHO_FOR),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],

  // ---- Property: each listing type asks only for what applies to it ----
  // Sale forms lead with ownership; rental forms lead with how the rent is
  // paid, availability and utilities. Commercial types ask whether they are
  // for sale or for rent first and show the matching questions (showIf).
  // Nothing about utilities, ownership or an address is ever mandatory.
  'property/House for Sale': [
    { key: 'bedrooms', label: 'Bedrooms', type: 'select', options: BEDROOMS, required: true },
    { key: 'bathrooms', label: 'Bathrooms', type: 'select', options: BATHROOMS },
    { key: 'size', label: 'Size (sqm)', type: 'text' },
    FURNISHED_FIELD,
    ELECTRICITY_FIELD,
    WATER_FIELD,
    PARKING_FIELD,
    { key: 'yearBuilt', label: 'Year Built', type: 'year' },
    { key: 'titleDeed', label: 'Title deed', type: 'select', options: YES_NO_NOT_SURE },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/House for Rent': [
    RENTAL_KIND_FIELD,
    wholePlace({ key: 'bedrooms', label: 'Bedrooms', type: 'select', options: BEDROOMS, required: true }),
    wholePlace({ key: 'bathrooms', label: 'Bathrooms', type: 'select', options: BATHROOMS }),
    wholePlace({ key: 'size', label: 'Size (sqm)', type: 'text' }),
    { ...FURNISHED_FIELD, showIf: { key: 'rentalKind', equals: [''] } },
    RENT_PERIOD_FIELD,
    AVAILABILITY_FIELD,
    ELECTRICITY_FIELD,
    WATER_FIELD,
    { key: 'bathroomType', label: 'Bathroom', type: 'select', options: ['Private bathroom', 'Shared bathroom'], showIf: ONE_ROOM },
    { key: 'utilitiesIncluded', label: 'Utilities included in rent', type: 'select', options: ['Yes', 'No'] },
    wholePlace(PARKING_FIELD),
    wholePlace({ key: 'leaseTerm', label: 'Minimum lease', type: 'select', options: LEASE_TERMS }),
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/Apartment for Sale': [
    { key: 'bedrooms', label: 'Bedrooms', type: 'select', options: BEDROOMS, required: true },
    { key: 'bathrooms', label: 'Bathrooms', type: 'select', options: BATHROOMS },
    { key: 'floor', label: 'Floor', type: 'text' },
    { key: 'size', label: 'Size (sqm)', type: 'text' },
    FURNISHED_FIELD,
    ELECTRICITY_FIELD,
    WATER_FIELD,
    PARKING_FIELD,
    { key: 'titleDeed', label: 'Title deed', type: 'select', options: YES_NO_NOT_SURE },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/Apartment for Rent': [
    RENTAL_KIND_FIELD,
    wholePlace({ key: 'bedrooms', label: 'Bedrooms', type: 'select', options: BEDROOMS, required: true }),
    wholePlace({ key: 'bathrooms', label: 'Bathrooms', type: 'select', options: BATHROOMS }),
    wholePlace({ key: 'floor', label: 'Floor', type: 'text' }),
    wholePlace({ key: 'size', label: 'Size (sqm)', type: 'text' }),
    { ...FURNISHED_FIELD, showIf: { key: 'rentalKind', equals: [''] } },
    RENT_PERIOD_FIELD,
    AVAILABILITY_FIELD,
    ELECTRICITY_FIELD,
    WATER_FIELD,
    { key: 'bathroomType', label: 'Bathroom', type: 'select', options: ['Private bathroom', 'Shared bathroom'], showIf: ONE_ROOM },
    { key: 'utilitiesIncluded', label: 'Utilities included in rent', type: 'select', options: ['Yes', 'No'] },
    wholePlace(PARKING_FIELD),
    wholePlace({ key: 'leaseTerm', label: 'Minimum lease', type: 'select', options: LEASE_TERMS }),
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  // A single room (or a room in a shared compound) — no bedroom count, no
  // parking or size questions; just what a person looking for a room asks.
  'property/Single Room for Rent': [
    RENT_PERIOD_FIELD,
    FURNISHED_FIELD,
    { key: 'bathroomType', label: 'Bathroom', type: 'select', options: ['Private bathroom', 'Shared bathroom'] },
    ELECTRICITY_FIELD,
    WATER_FIELD,
    { key: 'utilitiesIncluded', label: 'Utilities included in rent', type: 'select', options: ['Yes', 'No'] },
    AVAILABILITY_FIELD,
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/Land': [
    { key: 'size', label: 'Area', type: 'text', required: true },
    { key: 'unit', label: 'Unit', type: 'select', options: ['sqm', 'Hectare', 'Acre'] },
    { key: 'landType', label: 'Purpose', type: 'select', options: ['Residential', 'Commercial', 'Agricultural'] },
    { key: 'titleDeed', label: 'Title deed', type: 'select', options: YES_NO_NOT_SURE },
    { key: 'roadAccess', label: 'Road Access', type: 'select', options: YES_NO_NOT_SURE },
    { key: 'water', label: 'Water', type: 'select', options: YES_NO_NOT_SURE },
    { key: 'electricity', label: 'Electricity', type: 'select', options: YES_NO_NOT_SURE },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/Shop': [
    { ...offerField(), requiredForNew: true },
    rentPeriodWhenRented(),
    { key: 'size', label: 'Size (sqm)', type: 'text', required: true },
    { key: 'floor', label: 'Floor', type: 'text' },
    ELECTRICITY_FIELD,
    WATER_FIELD,
    PARKING_FIELD,
    { key: 'titleDeed', label: 'Title deed', type: 'select', options: YES_NO_NOT_SURE, showIf: { key: 'offer', equals: ['For sale'] } },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/Office': [
    { ...offerField(), requiredForNew: true },
    rentPeriodWhenRented(),
    { key: 'size', label: 'Size (sqm)', type: 'text', required: true },
    { key: 'floor', label: 'Floor', type: 'text' },
    ELECTRICITY_FIELD,
    WATER_FIELD,
    PARKING_FIELD,
    { key: 'titleDeed', label: 'Title deed', type: 'select', options: YES_NO_NOT_SURE, showIf: { key: 'offer', equals: ['For sale'] } },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/Commercial Property': [
    { ...offerField(), requiredForNew: true },
    rentPeriodWhenRented(),
    { key: 'size', label: 'Size (sqm)', type: 'text', required: true },
    { key: 'floor', label: 'Floor', type: 'text' },
    ELECTRICITY_FIELD,
    WATER_FIELD,
    PARKING_FIELD,
    { key: 'titleDeed', label: 'Title deed', type: 'select', options: YES_NO_NOT_SURE, showIf: { key: 'offer', equals: ['For sale'] } },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/Warehouse': [
    { ...offerField(), requiredForNew: true },
    rentPeriodWhenRented(),
    { key: 'size', label: 'Size (sqm)', type: 'text', required: true },
    { key: 'ceilingHeight', label: 'Ceiling Height (m)', type: 'text' },
    { key: 'loadingDock', label: 'Loading Dock', type: 'select', options: ['Yes', 'No'] },
    ELECTRICITY_FIELD,
    WATER_FIELD,
    PARKING_FIELD,
    { key: 'titleDeed', label: 'Title deed', type: 'select', options: YES_NO_NOT_SURE, showIf: { key: 'offer', equals: ['For sale'] } },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],
  'property/Guest House / Villa': [
    { ...offerField(), requiredForNew: true },
    rentPeriodWhenRented(STAY_PERIODS),
    { key: 'bedrooms', label: 'Bedrooms', type: 'select', options: BEDROOMS, required: true },
    { key: 'bathrooms', label: 'Bathrooms', type: 'select', options: BATHROOMS },
    FURNISHED_FIELD,
    ELECTRICITY_FIELD,
    WATER_FIELD,
    PARKING_FIELD,
    { key: 'pool', label: 'Swimming Pool', type: 'select', options: ['Yes', 'No'] },
    { key: 'titleDeed', label: 'Title deed', type: 'select', options: YES_NO_NOT_SURE, showIf: { key: 'offer', equals: ['For sale'] } },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],

  'property/Shared Accommodation': [
    pick('roomType', 'What is offered', ['Private room in a shared home', 'Shared room (beds)', 'Bed space', 'Student housing', 'Other'], { requiredForNew: true }),
    pick('sharedWith', 'Shared with', ['Men only', 'Women only', 'Families', 'Students', 'Mixed']),
    RENT_PERIOD_FIELD,
    { ...FURNISHED_FIELD },
    AVAILABILITY_FIELD,
    ELECTRICITY_FIELD,
    WATER_FIELD,
    { key: 'bathroomType', label: 'Bathroom', type: 'select', options: ['Private bathroom', 'Shared bathroom'] },
    { key: 'utilitiesIncluded', label: 'Utilities included in rent', type: 'select', options: ['Yes', 'No'] },
    NEIGHBORHOOD_FIELD,
    ADDRESS_FIELD,
    LANDMARK_FIELD,
  ],

  // ---- Jobs: same employment fields for every job type, never product fields ----
  jobs: [
    { key: 'company', label: 'Company', type: 'text', required: true },
    { key: 'salary', label: 'Salary', type: 'text' },
    { key: 'employmentType', label: 'Employment Type', type: 'select', options: ['Full-time', 'Part-time', 'Contract', 'Temporary'] },
    { key: 'experience', label: 'Experience Required', type: 'text' },
  ],

  // ---- Services: each trade asks its own questions (data/serviceConfig.ts); the bare entry is the general list ----
  services: buildServiceFields(),
  ...Object.fromEntries(SERVICE_SUBCATEGORIES.map((sub) => [`services/${sub}`, buildServiceFields(sub)])),

  // ---- Furniture: each piece type asks only for what applies to it ----
  'furniture/Sofas': [
    pick('sofaType', 'Sofa Type', ['2-seater', '3-seater', 'L-shaped / Corner', 'Sofa Set', 'Recliner', 'Sofa Bed', 'Majlis / Floor Seating', 'Armchair', 'Other'], { requiredForNew: true }),
    { key: 'material', label: 'Material', type: 'select', options: ['Leather', 'Fabric', 'Wood', 'Other'], required: true },
    { key: 'seats', label: 'Seats', type: 'select', options: ['1', '2', '3', '4', '5+'] },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/Beds': [
    pick('bedType', 'Bed Type', ['Standard', 'Bunk Bed', 'Sofa Bed', 'Storage Bed', 'Metal Frame', 'Kids Bed', 'Baby Cot', 'Other'], { requiredForNew: true }),
    { key: 'size', label: 'Bed Size', type: 'select', options: ['Single', 'Double', 'Queen', 'King'], required: true },
    pick('material', 'Frame Material', FURNITURE_MATERIALS),
    { key: 'mattressIncluded', label: 'Mattress Included', type: 'select', options: ['Yes', 'No'] },
  ],
  'furniture/Tables & Chairs': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Dining Table', 'Coffee Table', 'Office Desk', 'Chair Set', 'Dining Set (table + chairs)', 'Side Table', 'Console Table', 'Single Chair', 'Bar Stool', 'Plastic Chairs & Tables', 'Other'], required: true },
    pick('material', 'Material', FURNITURE_MATERIALS),
    pick('seats', 'Seats', ['1', '2', '4', '6', '8', '10+']),
  ],
  'furniture/Wardrobes': [
    { key: 'doors', label: 'Doors', type: 'select', options: ['2', '3', '4+'], required: true },
    pick('material', 'Material', FURNITURE_MATERIALS),
    { key: 'dimensions', label: 'Dimensions', type: 'text' },
  ],
  'furniture/Office Furniture': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Desk', 'Chair', 'Cabinet', 'Shelf', 'Executive Desk', 'Conference Table', 'Reception Desk', 'Filing Cabinet', 'Visitor / Waiting Chairs', 'Locker', 'Other'], required: true },
    pick('material', 'Material', FURNITURE_MATERIALS),
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'furniture/Outdoor Furniture': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Patio Set', 'Bench', 'Umbrella', 'Sun Lounger', 'Other'], required: true },
    { key: 'material', label: 'Material', type: 'select', options: ['Plastic', 'Metal', 'Wood', 'Rattan'] },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/Mattresses': [
    pick('mattressType', 'Mattress Type', ['Foam', 'Spring', 'Orthopedic', 'Memory Foam', 'Latex', 'Other'], { required: true }),
    pick('size', 'Size', ['Single', 'Double', 'Queen', 'King', 'Baby / Cot']),
    pick('thickness', 'Thickness', ['Under 15 cm', '15–20 cm', '20–25 cm', '25 cm+']),
  ],
  'furniture/Dressers & Cabinets': [
    pick('itemType', 'Item Type', ['Dresser / Chest of Drawers', 'Display Cabinet', 'Sideboard', 'Bedside Table', 'Dressing Table', 'Cupboard', 'Shoe Cabinet', 'Other'], { required: true }),
    pick('material', 'Material', FURNITURE_MATERIALS),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/TV Stands & Shelves': [
    pick('itemType', 'Item Type', ['TV Stand', 'Bookshelf', 'Wall Shelf', 'Shoe Rack', 'Room Divider', 'Corner Shelf', 'Other'], { required: true }),
    pick('material', 'Material', FURNITURE_MATERIALS),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/Kitchen Cabinets': [
    pick('itemType', 'Item Type', ['Full Kitchen Set', 'Base Cabinets', 'Wall Cabinets', 'Pantry Cabinet', 'Sink Unit', 'Countertop', 'Other'], { required: true }),
    pick('material', 'Material', FURNITURE_MATERIALS),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/Curtains & Blinds': [
    pick('itemType', 'Item Type', ['Curtains', 'Sheer / Net Curtains', 'Roller Blinds', 'Venetian Blinds', 'Curtain Rods & Rails', 'Other'], { required: true }),
    pick('material', 'Material', ['Cotton', 'Velvet', 'Linen', 'Polyester', 'Blackout', 'Other']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/Carpets & Rugs': [
    pick('itemType', 'Item Type', ['Carpet', 'Rug', 'Prayer Mat', 'Runner', 'Wall-to-wall Carpet', 'Door Mat', 'Other'], { required: true }),
    pick('rugSize', 'Size', ['Small (up to 1 × 1.5 m)', 'Medium (2 × 3 m)', 'Large (3 × 4 m)', 'Extra large (4 × 6 m)', 'By the meter / roll', 'Other']),
    pick('material', 'Material', ['Wool', 'Synthetic', 'Cotton', 'Silk', 'Other']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/Home Decor & Mirrors': [
    pick('itemType', 'Item Type', ['Wall Art', 'Mirror', 'Wall Clock', 'Vase', 'Artificial Plants & Flowers', 'Candles & Holders', 'Picture Frames', 'Decorative Items', 'Other'], { required: true }),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/Storage & Organizers': [
    pick('itemType', 'Item Type', ['Storage Boxes', 'Shelving Unit', 'Laundry Basket', 'Hangers', 'Shoe Organizer', 'Closet Organizer', 'Other'], { required: true }),
    pick('material', 'Material', FURNITURE_MATERIALS),
  ],
  'furniture/Bedding & Linen': [
    pick('itemType', 'Item Type', ['Bed Sheets', 'Blanket', 'Duvet / Comforter', 'Pillows', 'Towels', 'Tablecloth', 'Bedding Set', 'Other'], { required: true }),
    pick('size', 'Size', ['Single', 'Double', 'Queen', 'King']),
    pick('material', 'Material', ['Cotton', 'Polyester', 'Microfiber', 'Wool / Fleece', 'Other']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'furniture/School & Classroom Furniture': [
    pick('itemType', 'Item Type', ['Student Desk', 'Student Bench', 'Teacher Desk', 'Blackboard / Whiteboard', 'Classroom Chairs', 'Lab Furniture', 'Library Shelves', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('material', 'Material', FURNITURE_MATERIALS),
  ],

  // ---- Kitchen ----
  'kitchen/Cookware': [
    { key: 'material', label: 'Material', type: 'select', options: ['Non-stick', 'Stainless Steel', 'Cast Iron', 'Ceramic'], required: true },
    { key: 'setPieces', label: 'Set Pieces', type: 'text' },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'kitchen/Appliances': [
    { key: 'applianceType', label: 'Appliance Type', type: 'select', options: ['Fridge', 'Microwave', 'Blender', 'Oven', 'Kettle', 'Toaster', 'Rice Cooker', 'Coffee Machine', 'Air Fryer', 'Food Processor', 'Mixer', 'Juicer', 'Gas Cooker', 'Electric Cooker', 'Water Dispenser', 'Other'], required: true, control: 'dropdown' },
    { key: 'powerSource', label: 'Power Source', type: 'select', options: ['Electric', 'Gas'] },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'kitchen/Utensils': [
    { key: 'material', label: 'Material', type: 'select', options: ['Wood', 'Stainless Steel', 'Plastic', 'Silicone'], required: true },
    { key: 'setPieces', label: 'Set Pieces', type: 'text' },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'kitchen/Storage': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Containers', 'Jars', 'Shelving', 'Other'], required: true },
    pick('material', 'Material', ['Plastic', 'Glass', 'Stainless Steel', 'Wood', 'Ceramic', 'Other']),
    { key: 'setPieces', label: 'Set Pieces', type: 'text' },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'kitchen/Bakeware': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Baking Tray', 'Cake Tin', 'Mixing Bowl', 'Oven Mitt', 'Other'], required: true },
    { key: 'material', label: 'Material', type: 'select', options: ['Non-stick', 'Stainless Steel', 'Silicone', 'Glass'] },
    { key: 'setPieces', label: 'Set Pieces', type: 'text' },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],

  // ---- Construction ----
  'construction/Building Materials': [
    pick('materialType', 'Material Type', ['Cement', 'Sand', 'Gravel / Aggregates', 'Blocks / Bricks', 'Steel / Rebar', 'Timber / Wood', 'Paint', 'Tiles', 'Gypsum Board', 'Insulation', 'Glue / Adhesive', 'Waterproofing', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'Ton', 'Bag', 'Piece'] },
  ],
  'construction/Tools & Equipment': [
    pick('toolType', 'Tool Type', ['Hand Tool', 'Power Tool', 'Drill', 'Grinder', 'Saw', 'Welding Machine', 'Measuring Tool', 'Compressor', 'Concrete Mixer', 'Generator', 'Pressure Washer', 'Ladder', 'Tool Set', 'Other'], { required: true }),
    { key: 'powerSource', label: 'Power Source', type: 'select', options: ['Manual', 'Electric', 'Petrol'] },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'construction/Cement & Blocks': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Cement', 'Blocks', 'Bricks', 'Sand', 'Gravel'], required: true },
    { key: 'quantity', label: 'Quantity', type: 'text', required: true },
    { key: 'unit', label: 'Unit', type: 'select', options: ['Bag', 'Piece', 'Ton', 'Truckload'] },
  ],
  'construction/Electrical Supplies': [
    pick('itemType', 'Item Type', ['Cable / Wire', 'Switch', 'Socket', 'Circuit Breaker', 'Distribution Board', 'Light / Bulb', 'Conduit / Pipe', 'Junction Box', 'Extension Cord', 'Other'], { required: true }),
    { key: 'voltage', label: 'Voltage', type: 'text' },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Plumbing Supplies': [
    pick('itemType', 'Item Type', ['Pipe', 'Fitting / Elbow', 'Valve', 'Tap / Faucet', 'Toilet', 'Sink / Basin', 'Shower', 'Water Heater', 'Drain / Trap', 'Other'], { required: true }),
    pick('pipeSize', 'Pipe Size', PIPE_SIZES),
    { key: 'material', label: 'Material', type: 'select', options: ['PVC', 'Copper', 'Steel', 'Other'] },
  ],
  'construction/Roofing': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Roofing Sheets', 'Tiles', 'Gutters', 'Insulation', 'Other'], required: true },
    { key: 'material', label: 'Material', type: 'select', options: ['Metal', 'Clay Tile', 'Concrete', 'Other'] },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Steel & Metal Works': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Rebar', 'Steel Beams', 'Metal Sheets', 'Welded Frames', 'Other'], required: true },
    { key: 'quantity', label: 'Quantity', type: 'text' },
    { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'Ton', 'Piece', 'Meter'] },
  ],
  'construction/Doors & Frames': [
    pick('itemType', 'Door Type', ['Wooden Door', 'Steel / Iron Door', 'Security Door', 'Aluminium Door', 'Glass Door', 'PVC / Plastic Door', 'Garage / Roller Door', 'Sliding Door', 'Interior Door', 'Door Frame Only', 'Other'], { required: true }),
    pick('material', 'Material', ['Wood', 'Steel / Iron', 'Aluminium', 'Glass', 'PVC / Plastic', 'MDF', 'Other']),
    pick('doorSize', 'Size', DOOR_SIZES),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Windows & Glass': [
    pick('itemType', 'Window / Glass Type', ['Aluminium Window', 'Wooden Window', 'Steel Window', 'PVC Window', 'Sliding Window', 'Glass Panel / Sheet', 'Mirror', 'Window Frame Only', 'Louvre Glass', 'Other'], { required: true }),
    pick('glassType', 'Glass', ['Clear', 'Tinted', 'Frosted', 'Tempered / Safety', 'Double glazed', 'Not included']),
    pick('windowSize', 'Size', WINDOW_SIZES),
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Locks & Door Hardware': [
    pick('itemType', 'Item Type', ['Door Lock', 'Padlock', 'Door Handle / Knob', 'Hinges', 'Digital / Smart Lock', 'Door Closer', 'Bolts & Latches', 'Key Cutting Machine', 'Other'], { required: true }),
    pick('material', 'Material', ['Steel', 'Brass', 'Stainless Steel', 'Aluminium', 'Zinc alloy', 'Other']),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Gates, Fences & Security Grilles': [
    pick('itemType', 'Item Type', ['Steel Gate', 'Sliding Gate', 'Security Grille', 'Window Grille', 'Fence Panels', 'Razor / Barbed Wire', 'Chain-link Fence', 'Railing / Balustrade', 'Automatic Gate Motor', 'Other'], { required: true }),
    pick('material', 'Material', ['Steel / Iron', 'Stainless Steel', 'Aluminium', 'Wood', 'Wire / Mesh', 'Other']),
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Tiles & Flooring': [
    pick('itemType', 'Item Type', ['Floor Tiles', 'Wall Tiles', 'Ceramic Tiles', 'Porcelain Tiles', 'Marble', 'Granite', 'Parquet / Wood Flooring', 'Vinyl / Laminate', 'Skirting', 'Other'], { required: true }),
    pick('tileSize', 'Size', TILE_SIZES),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Square meter', 'Box', 'Piece']),
  ],
  'construction/Paints & Coatings': [
    pick('itemType', 'Product Type', ['Emulsion (Interior)', 'Exterior Paint', 'Gloss / Enamel', 'Primer / Undercoat', 'Wood Varnish', 'Spray Paint', 'Waterproof Coating', 'Putty / Filler', 'Thinner', 'Other'], { required: true }),
    pick('containerSize', 'Container Size', PAINT_SIZES),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Wood & Timber': [
    pick('itemType', 'Item Type', ['Timber / Planks', 'Plywood', 'MDF / Hardboard', 'Beams & Poles', 'Veneer', 'Bamboo', 'Other'], { required: true }),
    pick('woodType', 'Wood', ['Pine', 'Cypress', 'Eucalyptus', 'Teak', 'Mahogany', 'Oak', 'Mixed / Not sure']),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Piece', 'Sheet', 'Meter', 'Cubic meter']),
  ],
  'construction/Gypsum & Ceiling Materials': [
    pick('itemType', 'Item Type', ['Gypsum Board', 'Gypsum Powder', 'Ceiling Tiles', 'PVC Ceiling Panels', 'Ceiling Frame / Channels', 'Cornice / Moulding', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Piece', 'Sheet', 'Bag', 'Meter', 'Square meter']),
  ],
  'construction/Insulation, Adhesives & Sealants': [
    pick('itemType', 'Item Type', ['Thermal Insulation', 'Sound Insulation', 'Waterproofing Membrane', 'Tile Adhesive', 'Construction Glue', 'Silicone Sealant', 'Epoxy', 'Foam Spray', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Piece', 'Roll', 'Bag', 'Liter', 'Tube', 'Box']),
  ],
  'construction/Water Pumps & Tanks': [
    pick('itemType', 'Item Type', ['Submersible Pump', 'Surface Pump', 'Booster Pump', 'Solar Pump', 'Borehole Pump', 'Water Tank (Plastic)', 'Water Tank (Steel)', 'Pressure Tank', 'Other'], { required: true }),
    pick('tankSize', 'Tank Capacity', TANK_SIZES),
    pick('powerSource', 'Power Source', ['Electric', 'Solar', 'Diesel', 'Petrol', 'Manual', 'Not applicable']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'construction/Taps, Bathroom & Sanitary Ware': [
    pick('itemType', 'Item Type', ['Tap / Faucet', 'Shower Set', 'Toilet', 'Sink / Wash Basin', 'Bathtub', 'Bidet', 'Bathroom Cabinet', 'Bathroom Accessories', 'Water Heater', 'Other'], { required: true }),
    pick('material', 'Material', ['Ceramic', 'Stainless Steel', 'Brass', 'Plastic', 'Acrylic', 'Other']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Hand Tools': [
    pick('itemType', 'Tool Type', ['Hammer', 'Screwdriver', 'Spanner / Wrench', 'Pliers', 'Hand Saw', 'Chisel', 'Hand Plane', 'Tool Box / Tool Set', 'Trowel / Masonry Tools', 'Shovel / Pickaxe', 'Wheelbarrow', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'construction/Power Tools': [
    pick('itemType', 'Tool Type', ['Drill', 'Hammer Drill / Breaker', 'Angle Grinder', 'Circular Saw', 'Jigsaw', 'Sander', 'Planer', 'Router', 'Impact Driver', 'Heat Gun', 'Nail / Staple Gun', 'Pressure Washer', 'Other'], { required: true }),
    pick('powerSource', 'Power Source', ['Corded electric', 'Battery', 'Petrol', 'Air / Pneumatic']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'construction/Measuring & Testing Tools': [
    pick('itemType', 'Tool Type', ['Tape Measure', 'Spirit Level', 'Laser Level / Distance Meter', 'Multimeter', 'Clamp Meter', 'Voltage Tester', 'Calipers', 'Square / Protractor', 'Infrared Thermometer', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'construction/Hardware & Fasteners': [
    pick('itemType', 'Item Type', ['Nails', 'Screws', 'Bolts & Nuts', 'Washers', 'Hinges', 'Chains', 'Rope / Wire Rope', 'Brackets', 'Rivets & Anchors', 'Staples', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Piece', 'Box', 'Pack', 'kg', 'Meter', 'Roll']),
  ],
  'construction/Welding & Workshop Equipment': [
    pick('itemType', 'Item Type', ['Welding Machine', 'Welding Rods / Wire', 'Welding Helmet / Mask', 'Gas Cutting Kit', 'Air Compressor', 'Bench Vice', 'Workbench', 'Hydraulic Jack', 'Grinding Stone / Discs', 'Other'], { required: true }),
    pick('powerSource', 'Power Source', ['Electric', 'Petrol', 'Diesel', 'Manual']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'construction/Ladders & Scaffolding': [
    pick('itemType', 'Item Type', ['Ladder', 'Folding Ladder', 'Scaffolding', 'Platform', 'Formwork / Props', 'Other'], { required: true }),
    pick('material', 'Material', ['Aluminium', 'Steel', 'Wood', 'Fiberglass']),
    pick('height', 'Height', LADDER_HEIGHTS),
  ],
  'construction/Construction Machinery': [
    pick('itemType', 'Machine Type', ['Excavator', 'Bulldozer', 'Loader / Backhoe', 'Concrete Mixer', 'Concrete Vibrator', 'Compactor / Roller', 'Crane', 'Forklift', 'Dump Truck / Tipper', 'Water Bowser', 'Block-making Machine', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'year', label: 'Year', type: 'year' },
    pick('powerSource', 'Power Source', ['Diesel', 'Petrol', 'Electric']),
  ],
  'construction/Safety Equipment': [
    pick('itemType', 'Item Type', ['Safety Helmet', 'Safety Boots', 'Safety Gloves', 'Safety Glasses', 'Reflective Vest', 'Overalls', 'Safety Harness', 'Fire Extinguisher', 'Respirator / Mask', 'First Aid Kit', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],

  // ---- Electrical & Lighting ----
  'electrical/Light Bulbs & LED Lights': [
    pick('itemType', 'Light Type', ['LED Bulb', 'Tube Light', 'LED Strip', 'Spotlight / Downlight', 'Panel Light', 'Flood Light', 'Emergency Light', 'Other'], { required: true }),
    pick('wattage', 'Power', BULB_WATTAGES),
    pick('lightColor', 'Light Color', COLOR_TEMPERATURES),
    pick('capType', 'Cap / Fitting', ['E27 (screw)', 'E14 (small screw)', 'B22 (pin)', 'GU10', 'G13 (tube)', 'Integrated / None']),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'electrical/Chandeliers & Ceiling Lights': [
    pick('itemType', 'Light Type', ['Chandelier', 'Pendant Light', 'Ceiling Light', 'Ceiling Fan with Light', 'Crystal Chandelier', 'Other'], { required: true }),
    pick('style', 'Style', ['Modern', 'Classic', 'Crystal', 'Industrial', 'Other']),
    pick('lightColor', 'Light Color', COLOR_TEMPERATURES),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'electrical/Indoor Lighting': [
    pick('itemType', 'Light Type', ['Wall Light', 'Table Lamp', 'Floor Lamp', 'Bedside Lamp', 'Decorative Light', 'Night Light', 'Rechargeable Lamp', 'Other'], { required: true }),
    pick('lightColor', 'Light Color', COLOR_TEMPERATURES),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'electrical/Outdoor & Street Lighting': [
    pick('itemType', 'Light Type', ['Flood Light', 'Street Light', 'Solar Street Light', 'Garden Light', 'Gate / Wall Lamp', 'Security Light with Sensor', 'Other'], { required: true }),
    pick('powerSource', 'Power Source', ['Mains electric', 'Solar', 'Battery']),
    pick('wattage', 'Power', ['Under 10 W', '10–30 W', '30–60 W', '60–100 W', '100–200 W', '200 W+']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'electrical/Cables & Wires': [
    pick('itemType', 'Cable Type', ['House Wire', 'Flexible Cable', 'Armoured Cable', 'Extension Cord / Reel', 'Coaxial / TV Cable', 'Network Cable (LAN)', 'Speaker Cable', 'Solar Cable', 'Welding Cable', 'Other'], { required: true }),
    pick('wireSize', 'Size', WIRE_SIZES),
    pick('unit', 'Sold by', ['Roll', 'Meter', 'Piece']),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'electrical/Switches & Sockets': [
    pick('itemType', 'Item Type', ['Wall Switch', 'Wall Socket', 'Dimmer', 'Multi-plug / Power Strip', 'Plug', 'Adapter', 'Doorbell', 'Other'], { required: true }),
    pick('ampRating', 'Rating', AMP_RATINGS),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'electrical/Circuit Breakers & Distribution Boards': [
    pick('itemType', 'Item Type', ['Circuit Breaker (MCB)', 'Residual Current Breaker (RCD)', 'Distribution Board', 'Fuse / Fuse Box', 'Isolator Switch', 'Contactor', 'Electrical Panel', 'Other'], { required: true }),
    pick('ampRating', 'Rating', AMP_RATINGS),
    pick('phase', 'Phase', ['Single phase', 'Three phase']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'electrical/Transformers & Voltage Regulators': [
    pick('itemType', 'Item Type', ['Transformer', 'Voltage Stabilizer / Regulator', 'Voltage Converter', 'Surge Protector', 'Other'], { required: true }),
    pick('powerRating', 'Power', ['Under 1 kVA', '1–3 kVA', '3–10 kVA', '10–50 kVA', '50 kVA+']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'electrical/Electrical Installation Materials': [
    pick('itemType', 'Item Type', ['Conduit / Pipe', 'Junction Box', 'Cable Tray / Trunking', 'Cable Clips / Ties', 'Insulation Tape', 'Cable Lugs / Connectors', 'Earth Rod', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Piece', 'Box', 'Pack', 'Roll', 'Meter']),
  ],
  'electrical/Other Electrical Equipment': [
    pick('itemType', 'Item Type', ['Electric Motor', 'Timer / Controller', 'Electricity Meter', 'Extension Reel', 'Battery Charger', 'Electric Fence Energizer', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],

  // ---- Home Appliances ----
  'appliances/Refrigerators & Freezers': [
    pick('applianceType', 'Type', ['Single Door', 'Double Door', 'Side by Side', 'Chest Freezer', 'Upright Freezer', 'Mini Fridge', 'Display / Showcase Fridge', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('capacity', 'Capacity', FRIDGE_CAPACITIES),
    pick('coolingType', 'Cooling', ['Frost free (no frost)', 'Direct cool']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'appliances/Washing Machines & Dryers': [
    pick('applianceType', 'Type', ['Front Load', 'Top Load', 'Twin Tub', 'Semi-automatic', 'Washer-Dryer', 'Dryer Only', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('capacity', 'Capacity', WASHER_CAPACITIES),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'appliances/Air Conditioners': [
    pick('applianceType', 'Type', ['Split (Wall)', 'Window', 'Portable', 'Floor Standing', 'Cassette / Ceiling', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('capacity', 'Capacity', AC_CAPACITIES),
    pick('inverter', 'Inverter', ['Yes', 'No']),
    pick('acMode', 'Mode', ['Cooling only', 'Cooling & heating']),
  ],
  'appliances/Fans & Heaters': [
    pick('applianceType', 'Type', ['Ceiling Fan', 'Standing Fan', 'Table Fan', 'Wall Fan', 'Exhaust Fan', 'Air Cooler', 'Electric Heater', 'Oil Heater', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'appliances/Water Dispensers & Heaters': [
    pick('applianceType', 'Type', ['Water Dispenser (Hot & Cold)', 'Water Cooler', 'Electric Water Heater (Geyser)', 'Solar Water Heater', 'Instant Water Heater', 'Water Purifier / Filter', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('capacity', 'Capacity', ['Under 20 L', '20–50 L', '50–100 L', '100–200 L', '200 L+', 'Not applicable']),
  ],
  'appliances/Cookers & Ovens': [
    pick('applianceType', 'Type', ['Gas Cooker', 'Electric Cooker', 'Gas & Electric Cooker', 'Built-in Hob', 'Electric Oven', 'Gas Oven', 'Table-top Burner', 'Cooker Hood', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('burners', 'Burners', ['1', '2', '3', '4', '5', '6']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'appliances/Microwaves': [
    pick('applianceType', 'Type', ['Solo', 'Grill', 'Convection', 'Built-in', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('capacity', 'Capacity', ['Up to 20 L', '20–25 L', '25–30 L', '30 L+']),
  ],
  'appliances/Blenders & Mixers': [
    pick('applianceType', 'Type', ['Blender', 'Hand Blender', 'Food Processor', 'Stand Mixer', 'Hand Mixer', 'Juicer', 'Meat Grinder', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('power', 'Power', ['Under 300 W', '300–600 W', '600–1,000 W', '1,000 W+']),
  ],
  'appliances/Kettles, Coffee & Rice Cookers': [
    pick('applianceType', 'Type', ['Electric Kettle', 'Coffee Machine', 'Espresso Machine', 'Rice Cooker', 'Toaster', 'Sandwich Maker', 'Air Fryer', 'Pressure Cooker', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'appliances/Vacuum Cleaners & Irons': [
    pick('applianceType', 'Type', ['Vacuum Cleaner', 'Robot Vacuum', 'Steam Iron', 'Dry Iron', 'Garment Steamer', 'Floor Polisher', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'appliances/Other Home Appliances': [
    pick('applianceType', 'Type', ['Sewing Machine', 'Air Purifier', 'Dehumidifier', 'Water Pump (Household)', 'Electric Stove / Hot Plate', 'Hair Dryer', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],

  // ---- Agriculture ----
  'agriculture/Livestock': [
    { key: 'animalType', label: 'Animal Type', type: 'select', options: ['Cow', 'Goat', 'Sheep', 'Camel', 'Donkey', 'Other'], required: true },
    { key: 'quantity', label: 'Quantity', type: 'text', required: true },
    pick('age', 'Age', AGE_ANIMALS),
    pick('sex', 'Sex', ['Male', 'Female', 'Mixed']),
    pick('purpose', 'Purpose', ['Meat', 'Milk', 'Breeding', 'Work / Transport', 'Other']),
  ],
  'agriculture/Seeds & Crops': [
    pick('cropType', 'Crop Type', ['Maize', 'Wheat', 'Teff', 'Sorghum', 'Barley', 'Rice', 'Beans / Pulses', 'Sesame', 'Groundnut', 'Coffee', 'Vegetable Seeds', 'Fruit Seedlings', 'Fodder / Grass', 'Other'], { required: true }),
    pick('cropForm', 'Form', ['Seeds for planting', 'Harvested grain / produce', 'Seedlings']),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'Ton', 'Bag', 'Sack'] },
  ],
  'agriculture/Farm Equipment': [
    pick('equipmentType', 'Equipment Type', ['Tractor', 'Plough', 'Harrow / Cultivator', 'Planter / Seeder', 'Harvester / Combine', 'Thresher', 'Sprayer', 'Water Pump', 'Mower / Tiller', 'Trailer', 'Grain Mill / Grinder', 'Milking Machine', 'Other'], { required: true }),
    { key: 'powerSource', label: 'Power Source', type: 'select', options: ['Manual', 'Electric', 'Diesel', 'Petrol'] },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'agriculture/Irrigation': [
    { key: 'systemType', label: 'System Type', type: 'select', options: ['Drip', 'Sprinkler', 'Pump', 'Hose', 'Other'], required: true },
    pick('coverageArea', 'Coverage Area', ['Under 0.25 ha', '0.25–1 ha', '1–5 ha', '5–20 ha', '20 ha+']),
    { key: 'powerSource', label: 'Power Source', type: 'select', options: ['Electric', 'Diesel', 'Solar', 'Manual'] },
  ],
  'agriculture/Poultry Equipment': [
    { key: 'equipmentType', label: 'Equipment Type', type: 'select', options: ['Incubator', 'Feeder', 'Cage', 'Brooder', 'Other'], required: true },
    pick('capacity', 'Capacity', ['Up to 50', '50–100', '100–500', '500–1,000', '1,000+']),
    { key: 'powerSource', label: 'Power Source', type: 'select', options: ['Electric', 'Manual', 'Solar'] },
  ],
  'agriculture/Greenhouse & Nursery': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Greenhouse Kit', 'Seedlings', 'Plant Pots', 'Grow Lights', 'Other'], required: true },
    pick('size', 'Size', ['Small (up to 20 m²)', 'Medium (20–100 m²)', 'Large (100–500 m²)', 'Commercial (500 m²+)', 'Not applicable']),
  ],
  'agriculture/Tractors': [
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'model', label: 'Model', type: 'text' },
    { key: 'year', label: 'Year', type: 'year' },
    pick('horsepower', 'Engine Power', HORSEPOWER_RANGES),
    pick('driveType', 'Drive', ['2WD', '4WD']),
  ],
  'agriculture/Fertilizers & Pesticides': [
    pick('itemType', 'Product Type', ['Urea', 'DAP', 'NPK', 'Organic Fertilizer / Compost', 'Pesticide / Insecticide', 'Herbicide', 'Fungicide', 'Plant Growth Booster', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['kg', 'Bag (50 kg)', 'Ton', 'Liter', 'Pack']),
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'agriculture/Animal Feed': [
    pick('itemType', 'Feed Type', ['Cattle Feed', 'Poultry Feed', 'Goat / Sheep Feed', 'Fish Feed', 'Hay / Fodder', 'Bran (Maize / Wheat)', 'Mineral Block / Salt Lick', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['kg', 'Sack (50 kg)', 'Ton', 'Bale']),
  ],
  'agriculture/Agricultural Tools': [
    pick('itemType', 'Tool Type', ['Hoe', 'Shovel / Spade', 'Machete / Panga', 'Sickle', 'Wheelbarrow', 'Hand Sprayer', 'Pruning Tools', 'Watering Can', 'Hand Plough', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
  'agriculture/Livestock Equipment': [
    pick('itemType', 'Equipment Type', ['Milking Machine', 'Water Trough', 'Feeder', 'Animal Fence / Panels', 'Veterinary Equipment', 'Ear Tags', 'Animal Cage / Crate', 'Other'], { required: true }),
    pick('powerSource', 'Power Source', ['Electric', 'Manual', 'Solar', 'Not applicable']),
  ],

  // ---- Beauty ----
  'beauty/Skincare': [
    pick('productType', 'Product Type', ['Face Cream', 'Body Lotion', 'Cleanser / Face Wash', 'Serum', 'Sunscreen', 'Moisturizer', 'Face Mask', 'Toner', 'Skin Lightening / Treatment', 'Other'], { requiredForNew: true }),
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'skinType', label: 'Skin Type', type: 'select', options: ['Oily', 'Dry', 'Combination', 'All Types'] },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'beauty/Makeup': [
    pick('productType', 'Product Type', ['Foundation', 'Face Powder', 'Lipstick / Lip Gloss', 'Mascara', 'Eyeliner / Eyeshadow', 'Blush / Highlighter', 'Concealer', 'Makeup Kit / Set', 'Makeup Remover', 'Makeup Brushes', 'Other'], { requiredForNew: true }),
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'shade', label: 'Shade', type: 'text' },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'beauty/Haircare': [
    pick('productType', 'Product Type', ['Shampoo', 'Conditioner', 'Hair Oil', 'Hair Cream / Gel', 'Hair Dye / Color', 'Hair Treatment / Mask', 'Hair Relaxer', 'Other'], { requiredForNew: true }),
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    { key: 'hairType', label: 'Hair Type', type: 'select', options: ['Straight', 'Curly', 'Coily', 'All Types'] },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'beauty/Fragrances': [
    pick('productType', 'Product Type', ['Perfume (Eau de Parfum)', 'Eau de Toilette', 'Body Spray / Mist', 'Oud / Bakhoor', 'Incense / Frankincense', 'Perfume Oil / Attar', 'Deodorant', 'Gift Set', 'Other'], { requiredForNew: true }),
    { key: 'brand', label: 'Brand', type: 'text', required: true },
    pick('volume', 'Volume', BEAUTY_VOLUMES),
    { key: 'gender', label: 'Gender', type: 'select', options: ['Men', 'Women', 'Unisex'] },
  ],
  'beauty/Nails': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Nail Polish', 'Press-on Nails', 'Nail Tools', 'Nail Art Kit', 'Other'], required: true },
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'shade', label: 'Shade', type: 'text' },
  ],
  'beauty/Traditional & Henna': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Henna Cones', 'Malmal / Uunsi', 'Dirac Accessories', 'Other'], required: true },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'beauty/Wigs & Hair Extensions': [
    pick('itemType', 'Item Type', ['Wig', 'Hair Extensions', 'Weave / Bundles', 'Braiding Hair', 'Closure / Frontal', 'Other'], { required: true }),
    pick('hairMaterial', 'Hair Material', ['Human hair', 'Synthetic', 'Blend']),
    pick('hairLength', 'Length', ['Short (under 25 cm)', 'Medium (25–45 cm)', 'Long (45–60 cm)', 'Extra long (60 cm+)']),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  "beauty/Men's Grooming & Shaving": [
    pick('productType', 'Product Type', ['Razor / Shaver', 'Shaving Cream / Gel', 'Beard Oil / Balm', 'Trimmer / Clipper', 'Aftershave', 'Hair Wax / Pomade', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'beauty/Bath & Body': [
    pick('productType', 'Product Type', ['Shower Gel', 'Body Wash', 'Soap', 'Body Scrub', 'Body Lotion', 'Body Oil / Butter', 'Bath Salts', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('volume', 'Volume', BEAUTY_VOLUMES),
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'beauty/Oral Care': [
    pick('productType', 'Product Type', ['Toothpaste', 'Toothbrush', 'Electric Toothbrush', 'Mouthwash', 'Dental Floss', 'Teeth Whitening Kit', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'beauty/Personal Hygiene': [
    pick('productType', 'Product Type', ['Sanitary Pads', 'Tampons', 'Deodorant', 'Hand Sanitizer', 'Wet Wipes', 'Tissue / Toilet Paper', 'Cotton Pads', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'beauty/Beauty Tools & Devices': [
    pick('productType', 'Product Type', ['Hair Dryer', 'Hair Straightener', 'Curling Iron', 'Makeup Brushes', 'Mirror', 'Facial Steamer', 'Nail Dryer', 'Shaver / Epilator', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('powerSource', 'Power Source', ['Electric', 'Rechargeable', 'Battery', 'Manual']),
  ],

  // ---- Sports ----
  'sports/Fitness Equipment': [
    pick('equipmentType', 'Equipment Type', ['Treadmill', 'Exercise Bike', 'Elliptical / Cross Trainer', 'Rowing Machine', 'Multi-gym', 'Weight Bench', 'Dumbbells', 'Barbell & Plates', 'Kettlebell', 'Punching Bag', 'Yoga Mat', 'Resistance Bands', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'weightCapacity', label: 'Weight Capacity', type: 'text' },
  ],
  'sports/Team Sports': [
    { key: 'sportType', label: 'Sport', type: 'select', options: ['Football', 'Basketball', 'Volleyball', 'Tennis', 'Table Tennis', 'Cricket', 'Handball', 'Badminton', 'Other'], required: true },
    pick('itemType', 'Item Type', ['Ball', 'Boots / Cleats', 'Jersey / Kit', 'Shin Guards', 'Goalkeeper Gloves', 'Goal / Net', 'Hoop / Basket', 'Racket / Bat', 'Other']),
    pick('size', 'Size', ['Size 3', 'Size 4', 'Size 5', 'Kids', 'Adult', 'S', 'M', 'L', 'XL', 'Other']),
  ],
  'sports/Outdoor & Camping': [
    pick('itemType', 'Item Type', ['Tent', 'Sleeping Bag', 'Hiking Backpack', 'Camping Stove', 'Cooler Box', 'Fishing Rod & Gear', 'Binoculars', 'Torch / Headlamp', 'Hiking Boots', 'Other'], { required: true }),
    pick('capacity', 'Capacity', ['1 person', '2 people', '4 people', '6 people', '8+ people', 'Not applicable']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'sports/Bicycles': [
    { key: 'bikeType', label: 'Bike Type', type: 'select', options: ['Mountain', 'Road', 'BMX', 'Kids', 'Electric', 'City / Commuter', 'Folding', 'Hybrid'], required: true },
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'frameSize', label: 'Wheel Size', type: 'select', options: ['12"', '14"', '16"', '18"', '20"', '24"', '26"', '27.5"', '28" / 700c', '29"'], legacyOptions: ['26 inch'] },
    // The database stores the number (0049 accepts whole numbers 1-30). "1" is shown as "Single speed" for this field only; the shared translation key "1" is untouched.
    // Older listings may hold "Single speed" (same meaning as 1, converted on edit) or "30+" (more than 30 gears: no number says that, so it is kept as written and never turned into 30).
    {
      key: 'gears',
      label: 'Gears',
      type: 'select',
      options: ['1', '3', '6', '7', '18', '21', '24', '27', '30'],
      optionLabels: { '1': 'Single speed', '3': '3 gears', '6': '6 gears', '7': '7 gears', '18': '18 gears', '21': '21 gears', '24': '24 gears', '27': '27 gears', '30': '30 gears', '30+': '30+ gears' },
      legacyAliases: { 'Single speed': '1' },
    },
  ],
  'sports/Swimming': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Swimwear', 'Goggles', 'Pool Float', 'Life Jacket', 'Other'], required: true },
    pick('size', 'Size', CLOTHING_SIZES),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'sports/Running & Athletics': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Running Shoes', 'Track Suit', 'Fitness Tracker', 'Other'], required: true },
    pick('size', 'Size', [...CLOTHING_SIZES, ...SHOE_SIZES.filter((s) => s !== 'Other')]),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'sports/Gym Machines': [
    pick('equipmentType', 'Machine Type', ['Treadmill', 'Exercise Bike', 'Elliptical / Cross Trainer', 'Rowing Machine', 'Multi-gym / Smith Machine', 'Leg Press / Weight Machine', 'Chest Press / Pec Deck', 'Lat Pulldown / Cable Machine', 'Home Gym', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('maxUserWeight', 'Maximum User Weight', USER_WEIGHT_LIMITS),
    pick('useType', 'Use', ['Home use', 'Commercial / Gym use']),
  ],
  'sports/Weights & Dumbbells': [
    pick('equipmentType', 'Item Type', ['Dumbbell', 'Dumbbell Set', 'Barbell', 'Weight Plates', 'Kettlebell', 'Weight Bench', 'Squat Rack', 'Medicine Ball', 'Other'], { required: true }),
    pick('weightRange', 'Weight', WEIGHT_CHOICES),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'sports/Boxing & Martial Arts': [
    pick('equipmentType', 'Item Type', ['Punching Bag', 'Boxing Gloves', 'Pads / Mitts', 'Head Guard', 'Karate / Judo Uniform', 'Skipping Rope', 'Other'], { required: true }),
    pick('size', 'Size', ['Kids', 'S', 'M', 'L', 'XL', '8 oz', '10 oz', '12 oz', '14 oz', '16 oz', 'Other']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'sports/Yoga & Exercise Accessories': [
    pick('equipmentType', 'Item Type', ['Yoga Mat', 'Resistance Bands', 'Foam Roller', 'Exercise Ball', 'Ab Roller', 'Skipping Rope', 'Gym Bag', 'Water Bottle / Shaker', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],

  // ---- Books ----
  'books/Textbooks': [
    pick('subject', 'Subject', SUBJECTS, { required: true }),
    pick('gradeLevel', 'Grade / Level', GRADE_LEVELS),
    { key: 'author', label: 'Author', type: 'text' },
  ],
  'books/Novels': [
    { key: 'author', label: 'Author', type: 'text', required: true },
    { key: 'genre', label: 'Genre', type: 'select', options: ['Fiction', 'Non-Fiction', 'Mystery', 'Romance', 'Biography', 'History', 'Poetry', 'Self-help', 'Business', 'Other'] },
    pick('language', 'Language', LANGUAGES),
  ],
  'books/Religious Books': [
    { key: 'religion', label: 'Religion', type: 'select', options: ['Islam', 'Christianity', 'Other'], required: true },
    pick('bookType', 'Book Type', ['Quran', 'Hadith', 'Tafsir', 'Fiqh / Islamic Law', 'Prayer / Dua Book', 'Bible', 'Hymn / Prayer Book', 'Religious Study', 'Other']),
    pick('language', 'Language', LANGUAGES),
  ],
  "books/Children's Books": [
    pick('ageRange', 'Age Range', AGE_RANGES_KIDS, { required: true }),
    pick('language', 'Language', LANGUAGES),
    pick('bookType', 'Book Type', ['Picture Book', 'Story Book', 'Coloring / Activity Book', 'Alphabet / Learning', 'Quran for Kids', 'Other']),
  ],
  'books/University & Exam Prep': [
    pick('subject', 'Subject / Exam', [...SUBJECTS.filter((s) => s !== 'Other'), 'National Exam Prep', 'Entrance Exam Prep', 'Professional Exam', 'Other'], { required: true }),
    { key: 'level', label: 'Level', type: 'select', options: ['High School', 'University', 'Entrance Exam', 'Professional'] },
    { key: 'author', label: 'Author / Publisher', type: 'text' },
  ],
  'books/Stationery & Office Supplies': [
    pick('itemType', 'Item Type', ['Pens', 'Pencils', 'Markers / Highlighters', 'Paper / Printing Paper', 'Folders & Files', 'Staplers & Punches', 'Envelopes', 'Glue & Tape', 'Whiteboard & Markers', 'Stamps & Ink', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Piece', 'Box', 'Pack', 'Carton', 'Ream', 'Dozen']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'books/Notebooks & Paper': [
    pick('itemType', 'Item Type', ['Exercise Book', 'Notebook', 'Diary / Planner', 'Sketch Book', 'Printing Paper (A4)', 'Drawing Paper', 'Sticky Notes', 'Other'], { required: true }),
    pick('pages', 'Pages', ['Up to 40', '48–60', '80–100', '120–200', '200+']),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Piece', 'Dozen', 'Pack', 'Carton', 'Ream']),
  ],
  'books/Art Supplies': [
    pick('itemType', 'Item Type', ['Paints (Acrylic / Oil / Water)', 'Brushes', 'Canvas', 'Colored Pencils', 'Crayons', 'Markers', 'Drawing Kit', 'Craft Supplies', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'books/School Supplies & Calculators': [
    pick('itemType', 'Item Type', ['School Bag', 'Calculator', 'Geometry Set', 'Lunch Box', 'Water Bottle', 'Pencil Case', 'School Uniform', 'Scientific Calculator', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],

  // ---- Baby ----
  'baby/Baby Gear': [
    pick('itemType', 'Item Type', ['Stroller / Pram', 'Car Seat', 'Baby Carrier', 'Walker', 'Bouncer / Swing', 'High Chair', 'Playpen', 'Baby Bath', 'Potty', 'Other'], { required: true }),
    pick('ageRange', 'Age Range', AGE_RANGES_KIDS),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'baby/Clothing': [
    pick('ageRange', 'Age Range', AGE_RANGES_KIDS, { required: true }),
    { key: 'gender', label: 'Gender', type: 'select', options: ['Boy', 'Girl', 'Unisex'] },
    pick('size', 'Size', KIDS_CLOTHING_SIZES),
    pick('clothingType', 'Clothing Type', ['Bodysuit / Romper', 'T-Shirt / Top', 'Dress', 'Trousers', 'Pajamas / Sleepsuit', 'Jacket / Sweater', 'Socks / Hats / Booties', 'Set', 'Other']),
  ],
  'baby/Toys': [
    pick('toyType', 'Toy Type', ['Educational', 'Dolls', 'Cars & Vehicles', 'Building Blocks', 'Soft Toys / Teddy', 'Outdoor Toys', 'Board Games / Puzzles', 'Electronic / Remote Control', 'Musical', 'Other']),
    pick('ageRange', 'Age Range', AGE_RANGES_KIDS),
    { key: 'material', label: 'Material', type: 'select', options: ['Plastic', 'Wood', 'Fabric', 'Other'] },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'baby/Feeding': [
    pick('itemType', 'Item Type', ['Feeding Bottle', 'Pacifier / Teether', 'Breast Pump', 'Sterilizer', 'Baby Food Maker', 'Bib', 'Baby Cup / Plate / Spoon', 'Formula Milk', 'Baby Food', 'Other'], { required: true }),
    { key: 'material', label: 'Material', type: 'select', options: ['Plastic', 'Glass', 'Silicone', 'Other'] },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'baby/Baby Safety': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Car Seat', 'Baby Monitor', 'Safety Gate', 'Socket Covers', 'Other'], required: true },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'baby/Baby Furniture': [
    pick('itemType', 'Item Type', ['Cot / Crib', 'Changing Table', 'High Chair', 'Playpen', 'Baby Wardrobe', 'Rocking Chair', 'Bassinet / Moses Basket', 'Other'], { required: true }),
    pick('material', 'Material', FURNITURE_MATERIALS),
    { key: 'color', label: 'Color', type: 'select', options: COLORS },
  ],
  'baby/Diapers & Baby Care': [
    pick('itemType', 'Item Type', ['Diapers', 'Baby Wipes', 'Baby Lotion / Oil', 'Baby Powder', 'Baby Shampoo / Soap', 'Diaper Cream', 'Baby Bag', 'Other'], { required: true }),
    pick('diaperSize', 'Size', ['Newborn', 'Size 1', 'Size 2', 'Size 3', 'Size 4', 'Size 5', 'Size 6', 'Not applicable']),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],

  // ---- Food: freshness, quantity, packaging and expiry — never "condition" ----
  'food/Groceries': [
    pick('itemType', 'Item Type', ['Rice', 'Pasta / Spaghetti', 'Wheat Flour', 'Maize Flour', 'Sugar', 'Salt', 'Cooking Oil', 'Ghee / Butter', 'Tea', 'Coffee', 'Spices', 'Beans / Lentils', 'Canned Food', 'Tomato Paste', 'Honey', 'Dates', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'Piece', 'Bag', 'Carton'] },
    { key: 'packaging', label: 'Packaging', type: 'select', options: PACKAGING_OPTIONS },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'food/Beverages': [
    pick('itemType', 'Item Type', ['Water', 'Soft Drinks', 'Juice', 'Energy Drinks', 'Tea', 'Coffee', 'Milk Drinks', 'Malt Drinks', 'Other'], { required: true }),
    pick('volume', 'Volume', DRINK_VOLUMES),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    { key: 'packaging', label: 'Packaging', type: 'select', options: PACKAGING_OPTIONS },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'food/Snacks': [
    pick('itemType', 'Item Type', ['Biscuits', 'Chips / Crisps', 'Chocolate', 'Candy / Sweets', 'Nuts', 'Popcorn', 'Cake / Cookies', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    { key: 'packaging', label: 'Packaging', type: 'select', options: PACKAGING_OPTIONS },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'food/Bakery': [
    pick('itemType', 'Item Type', ['Bread', 'Cake', 'Cookies / Biscuits', 'Pastry / Sambusa', 'Doughnuts', 'Birthday / Wedding Cake', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    { key: 'freshDate', label: 'Baked On', type: 'text' },
  ],
  'food/Fruits & Vegetables': [
    pick('itemType', 'Item Type', ['Banana', 'Mango', 'Orange', 'Lemon', 'Apple', 'Watermelon', 'Avocado', 'Papaya', 'Tomato', 'Onion', 'Potato', 'Carrot', 'Cabbage', 'Pepper', 'Garlic / Ginger', 'Leafy Greens', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text', required: true },
    { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'Piece', 'Crate', 'Sack'] },
    { key: 'freshness', label: 'Freshness', type: 'select', options: ['Fresh today', 'Fresh this week', 'Ripe — sell soon'] },
    { key: 'organic', label: 'Organic', type: 'select', options: ['Yes', 'No'] },
  ],
  'food/Frozen Foods': [
    pick('itemType', 'Item Type', ['Chicken', 'Beef', 'Fish', 'Burgers / Sausages', 'Frozen Vegetables', 'French Fries', 'Ice Cream', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'Piece', 'Pack', 'Carton'] },
    { key: 'packaging', label: 'Packaging', type: 'select', options: PACKAGING_OPTIONS },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'food/Rice, Flour & Grains': [
    pick('itemType', 'Item Type', ['Rice', 'Wheat Flour', 'Maize Flour', 'Sorghum', 'Teff', 'Injera', 'Pasta / Spaghetti', 'Oats / Cereal', 'Lentils / Beans', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['kg', 'Sack (25 kg)', 'Sack (50 kg)', 'Bag', 'Carton', 'Ton']),
    { key: 'packaging', label: 'Packaging', type: 'select', options: PACKAGING_OPTIONS },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'food/Cooking Oil, Sugar & Spices': [
    pick('itemType', 'Item Type', ['Cooking Oil', 'Ghee / Butter', 'Sugar', 'Salt', 'Spices', 'Berbere', 'Tomato Paste', 'Sauces / Vinegar', 'Tea', 'Coffee', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['kg', 'Liter', 'Bottle', 'Jerrycan', 'Carton', 'Sack']),
    { key: 'packaging', label: 'Packaging', type: 'select', options: PACKAGING_OPTIONS },
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'food/Meat & Fish': [
    pick('itemType', 'Item Type', ['Beef', 'Goat / Mutton', 'Camel Meat', 'Chicken', 'Fish', 'Sausages / Processed', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text', required: true },
    pick('unit', 'Unit', ['kg', 'Piece', 'Carton']),
    pick('meatState', 'State', ['Fresh', 'Chilled', 'Frozen']),
  ],
  'food/Dairy & Eggs': [
    pick('itemType', 'Item Type', ['Fresh Milk', 'Camel Milk', 'Powdered Milk', 'Yogurt', 'Cheese', 'Butter / Ghee', 'Eggs', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['Liter', 'kg', 'Piece', 'Tray (30 eggs)', 'Carton']),
    { key: 'expiry', label: 'Expiry Date', type: 'text' },
  ],
  'food/Dates, Honey & Nuts': [
    pick('itemType', 'Item Type', ['Dates', 'Honey', 'Peanuts', 'Cashews / Almonds', 'Dried Fruit', 'Seeds (Sesame, Sunflower)', 'Other'], { required: true }),
    { key: 'quantity', label: 'Quantity', type: 'text' },
    pick('unit', 'Unit', ['kg', 'Jar', 'Bottle', 'Pack', 'Carton']),
    { key: 'packaging', label: 'Packaging', type: 'select', options: PACKAGING_OPTIONS },
  ],

  // ---- Business Equipment ----
  'business/Office Equipment': [
    pick('equipmentType', 'Equipment Type', ['Photocopier', 'Printer', 'Paper Shredder', 'Laminator', 'Binding Machine', 'Telephone / PABX', 'Time Clock', 'Money Counter', 'Whiteboard', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'powerSource', label: 'Power Source', type: 'select', options: ['Electric', 'Battery', 'Manual'] },
  ],
  'business/POS & Retail': [
    pick('equipmentType', 'Equipment Type', ['POS Terminal / Cash Register', 'Barcode Scanner', 'Receipt Printer', 'Label Printer', 'Cash Drawer', 'Weighing Scale', 'Money Detector', 'Customer Display', 'Other'], { required: true }),
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'connectivity', label: 'Connectivity', type: 'select', options: ['Wired', 'Wireless', 'Bluetooth'] },
  ],
  'business/Industrial Machinery': [
    pick('machineType', 'Machine Type', ['Sewing Machine', 'Packaging Machine', 'Mill / Grinder', 'Water Drilling Rig', 'Concrete Mixer', 'Air Compressor', 'Lathe / CNC', 'Welding Machine', 'Printing Machine', 'Bakery Machine', 'Ice Maker', 'Other'], { required: true }),
    { key: 'powerSource', label: 'Power Source', type: 'select', options: ['Electric', 'Diesel', 'Petrol', 'Manual'] },
    { key: 'capacity', label: 'Capacity', type: 'text' },
  ],
  'business/Generators': [
    pick('powerOutput', 'Power Output', GENERATOR_OUTPUTS, { required: true }),
    { key: 'fuelType', label: 'Fuel Type', type: 'select', options: ['Diesel', 'Petrol', 'Gas', 'Solar'] },
    { key: 'brand', label: 'Brand', type: 'text' },
    pick('generatorType', 'Generator Type', ['Portable', 'Standby / Canopy (Silent)', 'Open Frame', 'Inverter Generator']),
    pick('phase', 'Phase', ['Single phase', 'Three phase']),
  ],
  'business/Restaurant Equipment': [
    { key: 'equipmentType', label: 'Equipment Type', type: 'select', options: ['Oven', 'Fridge/Freezer', 'Grill', 'Fryer', 'Dishwasher', 'Display Fridge', 'Mixer / Kneader', 'Coffee Machine', 'Juicer / Blender', 'Gas Stove / Burner', 'Food Warmer', 'Meat Slicer', 'Ice Cream Machine', 'Tables & Chairs (Commercial)', 'Extractor Hood', 'Other'], required: true, control: 'dropdown' },
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'powerSource', label: 'Power Source', type: 'select', options: ['Electric', 'Gas'] },
  ],
  'business/Solar & Power Backup': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Solar Panel', 'Inverter', 'Battery Bank', 'UPS', 'Full Kit', 'Solar Charge Controller', 'Solar Street Light', 'Solar Water Heater', 'Voltage Stabilizer', 'Lithium Battery', 'Deep-cycle Battery', 'Solar Lantern / Light', 'Other'], required: true, control: 'dropdown' },
    { key: 'capacity', label: 'Capacity', type: 'text' },
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'business/Safes & Lockers': [
    pick('itemType', 'Item Type', ['Home Safe', 'Office / Cash Safe', 'Fire-resistant Safe', 'Wall Safe', 'Staff Lockers', 'Key Cabinet', 'Other'], { required: true }),
    pick('lockType', 'Lock Type', ['Key', 'Digital Code', 'Fingerprint', 'Key + Code']),
    { key: 'brand', label: 'Brand', type: 'text' },
  ],
  'business/Shop Fittings & Display': [
    pick('itemType', 'Item Type', ['Shelving / Racks', 'Display Counter', 'Cash Counter', 'Mannequin', 'Display Case / Showcase', 'Shopping Basket / Trolley', 'Clothes Rack', 'Signboard / LED Sign', 'Other'], { required: true }),
    pick('material', 'Material', FURNITURE_MATERIALS),
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],

  // ---- Animals ----
  'animals/Pets': [
    { key: 'species', label: 'Species', type: 'select', options: ['Dog', 'Cat', 'Rabbit', 'Fish', 'Other'], required: true },
    pick('breed', 'Breed', ['Local / Mixed', 'German Shepherd', 'Rottweiler', 'Labrador', 'Husky', 'Persian Cat', 'Siamese Cat', 'Other pure breed']),
    pick('age', 'Age', AGE_ANIMALS),
    { key: 'vaccinated', label: 'Vaccinated', type: 'select', options: ['Yes', 'No'] },
  ],
  'animals/Livestock': [
    { key: 'animalType', label: 'Animal Type', type: 'select', options: ['Cow', 'Goat', 'Sheep', 'Camel', 'Donkey', 'Other'], required: true },
    pick('breed', 'Breed', ['Local / Indigenous', 'Crossbreed', 'Exotic / Improved', 'Pure breed', 'Other']),
    pick('age', 'Age', AGE_ANIMALS),
    { key: 'weight', label: 'Weight', type: 'text' },
    pick('sex', 'Sex', ['Male', 'Female', 'Mixed']),
    pick('purpose', 'Purpose', ['Meat', 'Milk', 'Breeding', 'Work / Transport', 'Other']),
  ],
  'animals/Birds': [
    pick('species', 'Species', ['Parrot', 'Pigeon', 'Canary / Finch', 'Lovebird', 'Cockatiel', 'Guinea Fowl', 'Ostrich', 'Peacock', 'Other'], { required: true }),
    pick('age', 'Age', AGE_ANIMALS),
    { key: 'cageIncluded', label: 'Cage Included', type: 'select', options: ['Yes', 'No'] },
  ],
  'animals/Poultry': [
    { key: 'poultryType', label: 'Type', type: 'select', options: ['Chicken', 'Duck', 'Turkey', 'Other'], required: true },
    { key: 'quantity', label: 'Quantity', type: 'text', required: true },
    pick('age', 'Age', ['Day-old chicks', 'Under 1 month', '1–3 months', '3–6 months', 'Adult (6+ months)']),
  ],
  'animals/Fish & Aquarium': [
    { key: 'itemType', label: 'Item Type', type: 'select', options: ['Fish', 'Aquarium Tank', 'Filter', 'Decorations', 'Other'], required: true },
    { key: 'quantity', label: 'Quantity', type: 'text' },
  ],
};

// Title examples — every subcategory (or category, when it has no subcategories)
// gets its own example, never one borrowed from another category. Stored WITHOUT
// the "e.g." prefix: the prefix is added by the active language
// (post.details.exampleWrap), and mobile reads the translated example from
// post.titleExamples.<key> (locales/*) and falls back to this English text.
// The web sell page has no i18n yet and uses this English text directly.
export const titleExamples: Record<string, string> = {
  'phones/Other Brands': 'Honor X9b, 256 GB',
  'vehicles/Pickups & Vans': 'Toyota Hilux Double Cab 2018, Diesel, 4WD',
  'vehicles/Scooters & Electric Bikes': 'Yadea electric scooter, 60 km range',
  'vehicles/Tires & Wheels': 'Set of 4 Bridgestone tires, 17 inch',
  'vehicles/Car Batteries': 'Exide 12V 70Ah car battery, new',
  'vehicles/Car Accessories': 'Leather seat covers for Toyota Corolla',
  'vehicles/Car Electronics & Audio': 'Pioneer car stereo with Bluetooth',
  'vehicles/Vehicle Maintenance Equipment': 'Hydraulic car jack, 3 ton',
  'vehicles/Other Vehicles': 'Toyota forklift 3 ton, diesel',
  'electronics/Smart Watches & Wearables': 'Apple Watch Series 9, 45 mm',
  'electronics/Projectors': 'Epson projector, Full HD, 3500 lumens',
  'electronics/Chargers, Cables & Power Banks': 'Anker 20,000 mAh power bank',
  'electronics/Storage Devices': 'SanDisk 128 GB flash drive',
  'electronics/Other Electronics': 'DJI Mini 3 drone with 2 batteries',
  'fashion/Traditional & Islamic Clothing': "Women's prayer dress and hijab set",
  'fashion/Sportswear': 'Adidas football jersey, size L',
  'fashion/Underwear & Sleepwear': "Men's cotton pajama set, size L",
  'fashion/Belts & Wallets': 'Genuine leather belt, black',
  'fashion/Sunglasses & Accessories': 'Ray-Ban style sunglasses, unisex',
  'property/Shared Accommodation': 'Shared room in a 3-bedroom house, near the market',
  'services/Carpenter': 'Door, window and cupboard carpentry',
  'services/Welding & Metalwork': 'Gates, grilles and steel frames welding',
  'services/Phone Repair': 'Screen and battery repair for all phones',
  'services/Tailoring': 'Dresses, suits and uniforms tailoring',
  'services/Printing & Copying': 'Banners, flyers and document printing',
  'services/Real Estate & Property': 'House and land agent, sales and rentals',
  'services/Handyman & Home Repair': 'Home repairs: leaks, doors, locks and fittings',
  'services/Car Wash': 'Car wash and interior cleaning',
  'furniture/Mattresses': 'Orthopedic mattress, queen size',
  'furniture/Dressers & Cabinets': 'Wooden dressing table with mirror',
  'furniture/TV Stands & Shelves': 'Wooden TV stand, fits up to 65 inch',
  'furniture/Kitchen Cabinets': 'Complete kitchen cabinet set, MDF',
  'furniture/Curtains & Blinds': 'Blackout curtains, 2 pairs',
  'furniture/Carpets & Rugs': 'Turkish carpet 3 x 4 m',
  'furniture/Home Decor & Mirrors': 'Large wall mirror with gold frame',
  'furniture/Storage & Organizers': 'Plastic storage boxes, set of 6',
  'furniture/Bedding & Linen': 'Cotton bed sheet set, queen',
  'furniture/School & Classroom Furniture': 'Student desks with benches, 20 pieces',
  'appliances/Refrigerators & Freezers': 'LG double door fridge, 400 L',
  'appliances/Washing Machines & Dryers': 'Samsung front load washer, 8 kg',
  'appliances/Air Conditioners': 'Gree split AC 18,000 BTU inverter',
  'appliances/Fans & Heaters': 'Standing fan, 3 speeds',
  'appliances/Water Dispensers & Heaters': 'Hot and cold water dispenser',
  'appliances/Cookers & Ovens': 'Gas cooker with oven, 4 burners',
  'appliances/Microwaves': 'Samsung microwave 23 L',
  'appliances/Blenders & Mixers': 'Kenwood food processor',
  'appliances/Kettles, Coffee & Rice Cookers': 'Electric kettle 1.7 L',
  'appliances/Vacuum Cleaners & Irons': 'Philips steam iron',
  'appliances/Other Home Appliances': 'Electric sewing machine, 8 stitches',
  'construction/Doors & Frames': 'Steel security door, 90 x 210 cm',
  'construction/Windows & Glass': 'Aluminium sliding windows with glass',
  'construction/Locks & Door Hardware': 'Yale door lock set with 3 keys',
  'construction/Gates, Fences & Security Grilles': 'Steel gate with side panels',
  'construction/Tiles & Flooring': 'Porcelain floor tiles 60 x 60 cm',
  'construction/Paints & Coatings': 'Crown emulsion paint 20 L, white',
  'construction/Wood & Timber': 'Pine timber planks 2 x 4',
  'construction/Gypsum & Ceiling Materials': 'Gypsum boards for ceiling',
  'construction/Insulation, Adhesives & Sealants': 'Tile adhesive 25 kg bags',
  'construction/Water Pumps & Tanks': '1000 L plastic water tank',
  'construction/Taps, Bathroom & Sanitary Ware': 'Complete toilet and sink set',
  'construction/Hand Tools': 'Stanley hammer and screwdriver set',
  'construction/Power Tools': 'Bosch cordless drill with 2 batteries',
  'construction/Measuring & Testing Tools': 'Digital multimeter',
  'construction/Hardware & Fasteners': 'Box of 3 inch nails, 25 kg',
  'construction/Welding & Workshop Equipment': '250 A welding machine',
  'construction/Ladders & Scaffolding': 'Aluminium extension ladder, 5 m',
  'construction/Construction Machinery': 'JCB backhoe loader, 2015',
  'construction/Safety Equipment': 'Safety helmets, box of 20',
  'electrical/Light Bulbs & LED Lights': 'LED bulbs 12 W, box of 20',
  'electrical/Chandeliers & Ceiling Lights': 'Crystal chandelier, 8 lights',
  'electrical/Indoor Lighting': 'Floor lamp with dimmer',
  'electrical/Outdoor & Street Lighting': '200 W LED flood light',
  'electrical/Cables & Wires': '2.5 mm house wire, 100 m roll',
  'electrical/Switches & Sockets': 'Wall switches and sockets, 10 pieces',
  'electrical/Circuit Breakers & Distribution Boards': '12-way distribution board with breakers',
  'electrical/Transformers & Voltage Regulators': '5 kVA voltage stabilizer',
  'electrical/Electrical Installation Materials': 'PVC conduit pipes, 3 m',
  'electrical/Other Electrical Equipment': 'Electric motor 3 HP',
  'agriculture/Tractors': 'Massey Ferguson 290 tractor, 2012',
  'agriculture/Fertilizers & Pesticides': 'DAP fertilizer, 50 kg bags',
  'agriculture/Animal Feed': 'Cattle feed, 50 kg sacks',
  'agriculture/Agricultural Tools': 'Garden hoes and shovels',
  'agriculture/Livestock Equipment': 'Milking machine for cows',
  'beauty/Wigs & Hair Extensions': 'Human hair wig, 20 inch',
  "beauty/Men's Grooming & Shaving": 'Philips beard trimmer',
  'beauty/Bath & Body': 'Dove body wash, 500 ml',
  'beauty/Oral Care': 'Oral-B electric toothbrush',
  'beauty/Personal Hygiene': 'Always sanitary pads, carton',
  'beauty/Beauty Tools & Devices': 'Hair dryer 2000 W',
  'sports/Gym Machines': 'Treadmill, 2.5 HP, foldable',
  'sports/Weights & Dumbbells': 'Adjustable dumbbell set, 20 kg',
  'sports/Boxing & Martial Arts': 'Everlast boxing gloves, 12 oz',
  'sports/Yoga & Exercise Accessories': 'Non-slip yoga mat',
  'books/Stationery & Office Supplies': 'A4 printing paper, 5 reams',
  'books/Notebooks & Paper': 'Exercise books, 96 pages, dozen',
  'books/Art Supplies': 'Acrylic paint set with brushes',
  'books/School Supplies & Calculators': 'Casio scientific calculator',
  'baby/Baby Furniture': 'Wooden baby cot with mattress',
  'baby/Diapers & Baby Care': 'Pampers diapers size 4, carton',
  'food/Rice, Flour & Grains': 'Basmati rice, 25 kg sack',
  'food/Cooking Oil, Sugar & Spices': 'Cooking oil 20 L jerrycan',
  'food/Meat & Fish': 'Fresh goat meat, per kg',
  'food/Dairy & Eggs': 'Fresh camel milk, per liter',
  'food/Dates, Honey & Nuts': 'Pure honey 1 kg jar',
  'business/Safes & Lockers': 'Fire-resistant office safe',
  'business/Shop Fittings & Display': 'Shop shelving racks, 10 units',
  'vehicles/Cars': 'Toyota Corolla 2018, Automatic',
  'vehicles/SUVs': 'Toyota Prado 2016, Diesel, 4WD',
  'vehicles/Trucks': 'Isuzu NPR 2015, 3-ton truck',
  'vehicles/Motorcycles': 'Honda CG 125, 2020',
  'vehicles/Bajaj': 'Bajaj RE three-wheeler, 2022',
  'vehicles/Spare Parts': 'Toyota Corolla front brake pads',
  'vehicles/Buses': 'Toyota Coaster 30-seater, 2017',
  'vehicles/Boats': 'Fiberglass fishing boat, 6 m',
  phones: 'Samsung Galaxy A55, 256 GB',
  'phones/iPhone': 'iPhone 14 Pro, 256 GB',
  'phones/Samsung': 'Samsung Galaxy A55, 256 GB',
  'phones/Tecno': 'Tecno Camon 30, 256 GB',
  'phones/Infinix': 'Infinix Note 40, 128 GB',
  'phones/Xiaomi': 'Xiaomi Redmi Note 13, 128 GB',
  'phones/Nokia': 'Nokia G42, 128 GB',
  'phones/Huawei': 'Huawei Nova 11, 256 GB',
  'phones/Oppo': 'Oppo Reno 11, 256 GB',
  'phones/Vivo': 'Vivo V29, 256 GB',
  'phones/Itel': 'Itel A70, 64 GB',
  'phones/Realme': 'Realme 11 Pro, 256 GB',
  'phones/Accessories': 'Fast charger with USB-C cable',
  'electronics/TVs': 'Samsung 55" 4K Smart TV',
  'electronics/Laptops': 'Dell Latitude 5420, 16 GB RAM',
  'electronics/Desktop Computers': 'HP EliteDesk desktop, Core i5, 16 GB RAM',
  'electronics/Computer Accessories': 'Logitech wireless keyboard and mouse',
  'electronics/Computer Parts': 'Kingston 16 GB DDR4 laptop RAM',
  'electronics/Cameras': 'Canon EOS 200D with lens',
  'electronics/Gaming': 'PlayStation 5 with 2 controllers',
  'electronics/Speakers': 'JBL Flip 6 Bluetooth speaker',
  'electronics/Audio & Microphones': 'Shure wireless handheld microphone set',
  'electronics/Tablets': 'Samsung Galaxy Tab A9, 64 GB',
  'electronics/Printers & Scanners': 'HP LaserJet all-in-one printer',
  'electronics/Networking & Security': 'TP-Link Wi-Fi 6 router',
  'fashion/Men': "Men's leather jacket, size L",
  'fashion/Women': "Women's abaya, size M",
  'fashion/Kids': "Kids' school uniform, age 8",
  'fashion/Shoes': 'Nike Air Max, size 42',
  'fashion/Watches': 'Casio digital watch, steel strap',
  'fashion/Bags': 'Leather handbag, black',
  'fashion/Jewelry': 'Gold-plated necklace set',
  'property/House for Sale': '4-bedroom house for sale in 01',
  'property/House for Rent': '2-bedroom house for rent in 01',
  'property/Apartment for Sale': '2-bedroom apartment for sale in 01',
  'property/Apartment for Rent': '2-bedroom apartment for rent in 01',
  'property/Land': 'Residential land for sale in 01',
  'property/Shop': 'Shop for rent near the main market',
  'property/Office': 'Office space for rent in the city center',
  'property/Commercial Property': 'Commercial building for sale in 01',
  'property/Warehouse': '500 sqm warehouse with loading dock',
  'property/Guest House / Villa': '4-bedroom villa with garden',
  jobs: 'Receptionist needed',
  'jobs/NGO Jobs': 'Program officer, humanitarian NGO',
  'jobs/Sales & Marketing Jobs': 'Sales representative needed',
  'services/Electrician': 'Licensed electrician for home wiring',
  'services/Plumber': 'Plumber for leak repair and installation',
  'services/Painter': 'Interior and exterior house painting',
  'services/Cleaning': 'Deep home cleaning service',
  'services/Internet': 'Home Wi-Fi installation and setup',
  'services/Transport': 'Pickup truck for hire, city and intercity',
  'services/Mechanic': 'Mobile car mechanic, all makes',
  'services/IT': 'Computer repair and network setup',
  'services/Tutor': 'Math tutor for high school students',
  'services/Salon': 'Home hairdressing and salon service',
  'services/Solar Installation': 'Solar panel installation and setup',
  'services/Generator Repair': 'Generator repair and maintenance',
  'services/Photography': 'Event and portrait photography',
  'services/Appliance Repair': 'Refrigerator and freezer repair at your home',
  'services/Construction & Maintenance': 'Welding and metal gate fabrication',
  'services/Graphic Design': 'Logo and social media design',
  'services/Video Production': 'Wedding and promo video editing',
  'services/Delivery & Courier': 'Same-day parcel delivery in the city',
  'services/Moving & Logistics': 'House moving with pickup truck and loaders',
  'services/Events & Catering': 'Wedding catering and event decoration',
  'services/Business Services': 'Accounting and bookkeeping for small businesses',
  'services/Other Services': 'Describe the service you offer',
  'furniture/Sofas': '3-seater leather sofa, barely used',
  'furniture/Beds': 'Queen size bed frame with mattress',
  'furniture/Tables & Chairs': '6-seater dining table set',
  'furniture/Wardrobes': '3-door wooden wardrobe',
  'furniture/Office Furniture': 'Office desk and chair set',
  'furniture/Outdoor Furniture': '4-piece patio furniture set',
  'kitchen/Cookware': 'Non-stick cookware set, 10 pieces',
  'kitchen/Appliances': 'Double-door fridge, energy saving',
  'kitchen/Utensils': 'Stainless steel utensil set',
  'kitchen/Storage': 'Airtight food storage containers, set of 5',
  'kitchen/Bakeware': 'Non-stick baking tray set',
  'construction/Building Materials': 'Steel rebar, 12mm, 50 pieces',
  'construction/Tools & Equipment': 'Bosch angle grinder, barely used',
  'construction/Cement & Blocks': '50 bags of cement, unopened',
  'construction/Electrical Supplies': 'Electrical cable, 100m roll',
  'construction/Plumbing Supplies': 'PVC pipes, 4 inch, 20 pieces',
  'construction/Roofing': 'Galvanized roofing sheets, 20 pieces',
  'construction/Steel & Metal Works': 'Welded steel gate frame',
  'agriculture/Livestock': 'Dairy cow, 3 years old',
  'agriculture/Seeds & Crops': 'Maize seeds, 50kg sack',
  'agriculture/Farm Equipment': 'Water pump for irrigation',
  'agriculture/Irrigation': 'Drip irrigation kit, covers 1 acre',
  'agriculture/Poultry Equipment': 'Automatic egg incubator, 100 capacity',
  'agriculture/Greenhouse & Nursery': 'Greenhouse kit, 20 sqm',
  'beauty/Skincare': 'Vitamin C serum, sealed',
  'beauty/Makeup': 'Full face makeup kit',
  'beauty/Haircare': 'Argan oil hair treatment set',
  'beauty/Fragrances': 'Designer perfume, 100ml, sealed',
  'beauty/Nails': 'Press-on nails set with glue',
  'beauty/Traditional & Henna': 'Natural henna cones, pack of 12',
  'sports/Fitness Equipment': 'Adjustable dumbbell set',
  'sports/Team Sports': 'Official size football',
  'sports/Outdoor & Camping': '4-person camping tent',
  'sports/Bicycles': 'Mountain bike, 21-speed',
  'sports/Swimming': 'Swimming goggles and cap set',
  'sports/Running & Athletics': 'Running shoes, size 43',
  'books/Textbooks': 'High school biology textbook',
  'books/Novels': 'Best-selling fiction novel',
  'books/Religious Books': 'Quran with translation',
  "books/Children's Books": 'Illustrated storybook, ages 4-8',
  'books/University & Exam Prep': 'University entrance exam prep guide',
  'baby/Baby Gear': 'Foldable baby stroller',
  'baby/Clothing': 'Baby clothes bundle, 0-6 months',
  'baby/Toys': 'Wooden building blocks set',
  'baby/Feeding': 'Baby bottle set with sterilizer',
  'baby/Baby Safety': 'Rear-facing car seat, barely used',
  'food/Groceries': 'Basmati rice, 25 kg bag',
  'food/Beverages': 'Bottled water, case of 24',
  'food/Snacks': 'Mixed nuts, 5 kg pack',
  'food/Bakery': 'Fresh bread, baked daily',
  'food/Fruits & Vegetables': 'Fresh bananas, 20 kg crate',
  'food/Frozen Foods': 'Frozen chicken, 10 kg pack',
  'business/Office Equipment': 'Photocopier, barely used',
  'business/POS & Retail': 'POS machine with receipt printer',
  'business/Industrial Machinery': 'Industrial sewing machine',
  'business/Generators': '5kVA diesel generator',
  'business/Restaurant Equipment': 'Commercial gas oven, 6-burner',
  'business/Solar & Power Backup': '5kW solar inverter kit',
  'animals/Pets': 'Persian cat, vaccinated',
  'animals/Livestock': 'Goat, healthy and vaccinated',
  'animals/Birds': 'Parrot with cage',
  'animals/Poultry': '20 laying hens',
  'animals/Fish & Aquarium': '60L aquarium with filter and fish',
  'property/Single Room for Rent': 'Single room for rent in 01',
  'jobs/Hotel Jobs': 'Hotel receptionist needed',
  'jobs/Restaurant Jobs': 'Cook needed for restaurant',
  'jobs/Office Jobs': 'Office assistant needed',
  'jobs/Construction Jobs': 'Mason needed for building site',
  'jobs/Driver Jobs': 'Driver needed, valid license',
  'jobs/Cleaner Jobs': 'Cleaner needed for office',
  'jobs/Healthcare Jobs': 'Nurse needed for clinic',
  'jobs/Education Jobs': 'Primary school teacher needed',
  'jobs/Security Jobs': 'Security guard needed, night shift',
  'jobs/Other Jobs': 'Shop assistant needed',
};

// Examples shown greyed-out inside empty text fields, so "Brand" on a motorcycle
// suggests Honda and on a fridge suggests Hisense — never a placeholder borrowed
// from another category. Keyed by the same scope as categoryFields (a bare
// category id applies to every subcategory that has no entry of its own for the
// field). Stored without the "e.g." prefix. Examples that are only brand names,
// model names or numbers need no translation; examples containing words are
// translated in locales/* under post.examples.<English text>.
export const fieldExamples: Record<string, Record<string, string>> = {
  'vehicles/Cars': { brand: 'Toyota', model: 'Corolla', mileage: '85000', engineSize: '1.6 L' },
  'vehicles/SUVs': { brand: 'Toyota', model: 'Prado', mileage: '120000', engineSize: '2.7 L' },
  'vehicles/Trucks': { brand: 'Isuzu', model: 'NPR', mileage: '150000' },
  'vehicles/Motorcycles': { brand: 'Honda', model: 'CG 125', mileage: '25000', engineCC: '125' },
  'vehicles/Bajaj': { brand: 'Bajaj', model: 'RE', mileage: '40000' },
  'vehicles/Spare Parts': { partType: 'Brake pads', compatibleBrand: 'Toyota', compatibleModel: 'Corolla' },
  'vehicles/Buses': { brand: 'Toyota', model: 'Coaster', mileage: '200000' },
  'vehicles/Boats': { lengthMeters: '6' },

  phones: { battery: '90' },
  'phones/iPhone': { brand: 'Apple', model: 'iPhone 14 Pro' },
  'phones/Samsung': { brand: 'Samsung', model: 'Galaxy A55' },
  'phones/Tecno': { brand: 'Tecno', model: 'Camon 30' },
  'phones/Infinix': { brand: 'Infinix', model: 'Note 40' },
  'phones/Xiaomi': { brand: 'Xiaomi', model: 'Redmi Note 13' },
  'phones/Nokia': { brand: 'Nokia', model: 'G42' },
  'phones/Huawei': { brand: 'Huawei', model: 'Nova 11' },
  'phones/Oppo': { brand: 'Oppo', model: 'Reno 11' },
  'phones/Vivo': { brand: 'Vivo', model: 'V29' },
  'phones/Itel': { brand: 'Itel', model: 'A70' },
  'phones/Realme': { brand: 'Realme', model: '11 Pro' },
  'phones/Accessories': { accessoryType: 'Fast charger', compatibleBrand: 'Samsung' },

  'electronics/Laptops': { brand: 'Dell', model: 'Latitude 5420' },
  'electronics/Desktop Computers': { brand: 'HP', model: 'EliteDesk 800' },
  'electronics/Computer Accessories': { brand: 'Logitech' },
  'electronics/Computer Parts': { brand: 'Kingston' },
  'electronics/TVs': { brand: 'Samsung', model: 'Crystal UHD' },
  'electronics/Cameras': { brand: 'Canon', model: 'EOS 200D' },
  'electronics/Speakers': { brand: 'JBL' },
  'electronics/Audio & Microphones': { brand: 'Shure' },
  'electronics/Tablets': { brand: 'Samsung', model: 'Galaxy Tab A9' },
  'electronics/Printers & Scanners': { brand: 'HP' },
  'electronics/Networking & Security': { brand: 'TP-Link' },

  'fashion/Men': { size: 'L', material: 'Cotton' },
  'fashion/Women': { size: 'M', material: 'Cotton' },
  'fashion/Kids': { size: 'Age 8', material: 'Cotton' },
  'fashion/Shoes': { size: '42', brand: 'Nike' },
  'fashion/Watches': { brand: 'Casio' },
  'fashion/Bags': { material: 'Leather' },
  'fashion/Jewelry': { material: 'Gold-plated' },

  property: { neighborhood: 'District 01', address: 'House 12, District 01', landmark: 'Near the main market', floor: 'Ground floor', size: '120' },
  'property/Apartment for Sale': { floor: '2nd floor' },
  'property/Apartment for Rent': { floor: '2nd floor' },
  'property/Land': { size: '500' },
  'property/Shop': { size: '40' },
  'property/Office': { size: '60' },
  'property/Commercial Property': { size: '300' },
  'property/Warehouse': { size: '500', ceilingHeight: '4' },

  jobs: { company: 'Your company name', salary: '300 USD per month', experience: '2 years' },
  services: {
    experience: '5 years',
    providerName: 'Hodan Electric Services',
    serviceArea: 'District 01 and nearby towns',
    serviceCapacity: '4 passengers',
    routes: 'City centre to the airport',
    subjects: 'Mathematics, English',
    supportedCapacity: '5 to 100 kVA',
    deliveryAreas: 'Whole city, pickup from shops',
    deliveryTime: 'Within 2 hours',
  },

  'furniture/Beds': { material: 'Wood' },
  'furniture/Tables & Chairs': { material: 'Wood', seats: '6' },
  'furniture/Wardrobes': { material: 'Wood', dimensions: '200 x 100 x 60 cm' },
  'furniture/Office Furniture': { material: 'Wood', quantity: '1' },

  'kitchen/Cookware': { setPieces: '10', brand: 'Tefal' },
  'kitchen/Appliances': { brand: 'Hisense' },
  'kitchen/Utensils': { setPieces: '12' },
  'kitchen/Storage': { material: 'Plastic', setPieces: '5' },
  'kitchen/Bakeware': { setPieces: '4' },

  'construction/Building Materials': { materialType: 'Rebar 12 mm', quantity: '50' },
  'construction/Tools & Equipment': { toolType: 'Angle grinder', brand: 'Bosch' },
  'construction/Cement & Blocks': { quantity: '50' },
  'construction/Electrical Supplies': { itemType: 'Electrical cable', voltage: '220', quantity: '100' },
  'construction/Plumbing Supplies': { itemType: 'PVC pipe', pipeSize: '4 inch' },
  'construction/Roofing': { quantity: '20' },
  'construction/Steel & Metal Works': { quantity: '100' },

  'agriculture/Livestock': { quantity: '5', age: '3 years' },
  'agriculture/Seeds & Crops': { cropType: 'Maize', quantity: '50' },
  'agriculture/Farm Equipment': { equipmentType: 'Water pump', brand: 'Honda' },
  'agriculture/Irrigation': { coverageArea: '1 acre' },
  'agriculture/Poultry Equipment': { capacity: '100 eggs' },
  'agriculture/Greenhouse & Nursery': { size: '20 sqm' },

  'beauty/Skincare': { brand: 'CeraVe', expiry: '12/2027' },
  'beauty/Makeup': { brand: 'Maybelline', shade: 'Medium beige', expiry: '12/2027' },
  'beauty/Haircare': { brand: 'Dove', expiry: '12/2027' },
  'beauty/Fragrances': { brand: 'Dior', volume: '100 ml' },
  'beauty/Nails': { brand: 'OPI', shade: 'Red' },
  'beauty/Traditional & Henna': { brand: 'Local brand' },

  'sports/Fitness Equipment': { equipmentType: 'Dumbbell set', brand: 'Decathlon', weightCapacity: '120' },
  'sports/Team Sports': { itemType: 'Football', size: '5' },
  'sports/Outdoor & Camping': { itemType: 'Camping tent', capacity: '4 people', brand: 'Coleman' },
  'sports/Bicycles': { brand: 'Giant' },
  'sports/Swimming': { size: 'M', brand: 'Speedo' },
  'sports/Running & Athletics': { size: '43', brand: 'Adidas' },

  'books/Textbooks': { subject: 'Biology', gradeLevel: 'Grade 10', author: 'Campbell' },
  'books/Novels': { author: 'Nuruddin Farah', language: 'Somali' },
  'books/Religious Books': { language: 'Arabic' },
  "books/Children's Books": { ageRange: '4-8 years', language: 'Somali' },
  'books/University & Exam Prep': { subject: 'Mathematics', author: 'Pearson' },

  'baby/Baby Gear': { itemType: 'Stroller', ageRange: '0-3 years', brand: 'Chicco' },
  'baby/Clothing': { ageRange: '0-6 months', size: '62' },
  'baby/Toys': { ageRange: '1-3 years', brand: 'Fisher-Price' },
  'baby/Feeding': { itemType: 'Feeding bottle', brand: 'Philips Avent' },
  'baby/Baby Safety': { brand: 'Graco' },

  'food/Groceries': { itemType: 'Basmati rice', quantity: '25', expiry: '12/2027' },
  'food/Beverages': { itemType: 'Bottled water', volume: '500 ml', quantity: '24', expiry: '12/2027' },
  'food/Snacks': { itemType: 'Mixed nuts', quantity: '5', expiry: '12/2027' },
  'food/Bakery': { itemType: 'Fresh bread', quantity: '20', freshDate: 'Today' },
  'food/Fruits & Vegetables': { itemType: 'Bananas', quantity: '20' },
  'food/Frozen Foods': { itemType: 'Frozen chicken', quantity: '10', expiry: '12/2027' },

  'business/Office Equipment': { equipmentType: 'Photocopier', brand: 'Canon' },
  'business/POS & Retail': { equipmentType: 'POS terminal', brand: 'Epson' },
  'business/Industrial Machinery': { machineType: 'Sewing machine', capacity: '100 pieces per hour' },
  'business/Generators': { powerOutput: '5 kVA', brand: 'Perkins' },
  'business/Restaurant Equipment': { brand: 'Hobart' },
  'business/Solar & Power Backup': { capacity: '5 kW', brand: 'Growatt' },

  'animals/Pets': { breed: 'Persian', age: '1 year' },
  'animals/Livestock': { breed: 'Boran', age: '2 years', weight: '35 kg' },
  'animals/Birds': { species: 'Parrot', age: '6 months' },
  'animals/Poultry': { quantity: '20', age: '5 months' },
  'animals/Fish & Aquarium': { quantity: '10' },
};

// Examples for the free-text fields of the subcategories added with the marketplace category expansion. Merged into fieldExamples below;
// an entry written by hand in fieldExamples always wins.
const expansionFieldExamples: Record<string, Record<string, string>> = {
  'vehicles/Pickups & Vans': { brand: 'Isuzu', model: 'Hilux', mileage: '90000' },
  'vehicles/Scooters & Electric Bikes': { brand: 'Honda', model: 'Primavera' },
  'vehicles/Tires & Wheels': { brand: 'Michelin', quantity: '10' },
  'vehicles/Car Batteries': { brand: 'Exide' },
  'vehicles/Car Electronics & Audio': { brand: 'Pioneer' },
  'vehicles/Vehicle Maintenance Equipment': { brand: 'Toyota' },
  'vehicles/Other Vehicles': { brand: 'Toyota' },
  'phones/Other Brands': { brand: 'Honor', model: 'X9b' },
  'phones/Accessories': { brand: 'Anker' },
  'electronics/Smart Watches & Wearables': { brand: 'Apple', model: 'Watch Series 9' },
  'electronics/Projectors': { brand: 'Epson' },
  'electronics/Chargers, Cables & Power Banks': { brand: 'Anker' },
  'electronics/Storage Devices': { brand: 'SanDisk' },
  'electronics/Other Electronics': { brand: 'Samsung' },
  'fashion/Sportswear': { brand: 'Nike' },
  'fashion/Sunglasses & Accessories': { brand: 'Nike' },
  'furniture/School & Classroom Furniture': { quantity: '10' },
  'kitchen/Utensils': { brand: 'Tefal' },
  'kitchen/Storage': { brand: 'Tefal' },
  'kitchen/Bakeware': { brand: 'Tefal' },
  'appliances/Refrigerators & Freezers': { brand: 'LG' },
  'appliances/Washing Machines & Dryers': { brand: 'LG' },
  'appliances/Air Conditioners': { brand: 'LG' },
  'appliances/Fans & Heaters': { brand: 'LG' },
  'appliances/Water Dispensers & Heaters': { brand: 'LG' },
  'appliances/Cookers & Ovens': { brand: 'LG' },
  'appliances/Microwaves': { brand: 'LG' },
  'appliances/Blenders & Mixers': { brand: 'LG' },
  'appliances/Kettles, Coffee & Rice Cookers': { brand: 'LG' },
  'appliances/Vacuum Cleaners & Irons': { brand: 'LG' },
  'appliances/Other Home Appliances': { brand: 'LG' },
  'construction/Doors & Frames': { quantity: '10' },
  'construction/Windows & Glass': { quantity: '10' },
  'construction/Locks & Door Hardware': { brand: 'Yale', quantity: '10' },
  'construction/Gates, Fences & Security Grilles': { quantity: '10' },
  'construction/Tiles & Flooring': { quantity: '10' },
  'construction/Paints & Coatings': { brand: 'Sadolin', quantity: '10' },
  'construction/Wood & Timber': { quantity: '10' },
  'construction/Gypsum & Ceiling Materials': { quantity: '10' },
  'construction/Insulation, Adhesives & Sealants': { brand: 'Bosch', quantity: '10' },
  'construction/Water Pumps & Tanks': { brand: 'Pedrollo' },
  'construction/Taps, Bathroom & Sanitary Ware': { quantity: '10' },
  'construction/Hand Tools': { brand: 'Bosch', quantity: '10' },
  'construction/Power Tools': { brand: 'Bosch' },
  'construction/Measuring & Testing Tools': { brand: 'Bosch' },
  'construction/Hardware & Fasteners': { quantity: '10' },
  'construction/Welding & Workshop Equipment': { brand: 'Bosch' },
  'construction/Construction Machinery': { brand: 'Caterpillar' },
  'construction/Safety Equipment': { quantity: '10' },
  'electrical/Light Bulbs & LED Lights': { brand: 'Philips', quantity: '10' },
  'electrical/Chandeliers & Ceiling Lights': { brand: 'Philips' },
  'electrical/Indoor Lighting': { brand: 'Philips' },
  'electrical/Outdoor & Street Lighting': { brand: 'Philips' },
  'electrical/Cables & Wires': { brand: 'Schneider Electric', quantity: '10' },
  'electrical/Switches & Sockets': { brand: 'Schneider Electric', quantity: '10' },
  'electrical/Circuit Breakers & Distribution Boards': { brand: 'Schneider Electric' },
  'electrical/Transformers & Voltage Regulators': { brand: 'Schneider Electric' },
  'electrical/Electrical Installation Materials': { quantity: '10' },
  'electrical/Other Electrical Equipment': { brand: 'Schneider Electric' },
  'agriculture/Tractors': { brand: 'John Deere', model: '290' },
  'agriculture/Fertilizers & Pesticides': { quantity: '10', expiry: '12/2027' },
  'agriculture/Animal Feed': { quantity: '10' },
  'agriculture/Agricultural Tools': { quantity: '10' },
  "beauty/Men's Grooming & Shaving": { brand: 'Nivea' },
  'beauty/Bath & Body': { brand: 'Nivea', expiry: '12/2027' },
  'beauty/Oral Care': { brand: 'Nivea', expiry: '12/2027' },
  'beauty/Personal Hygiene': { brand: 'Nivea', expiry: '12/2027' },
  'beauty/Beauty Tools & Devices': { brand: 'Nivea' },
  'sports/Gym Machines': { brand: 'Life Fitness' },
  'sports/Weights & Dumbbells': { brand: 'Life Fitness' },
  'sports/Boxing & Martial Arts': { brand: 'Life Fitness' },
  'sports/Yoga & Exercise Accessories': { brand: 'Life Fitness' },
  'books/Stationery & Office Supplies': { quantity: '10', brand: 'Generic' },
  'books/Notebooks & Paper': { quantity: '10' },
  'books/Art Supplies': { brand: 'Generic' },
  'books/School Supplies & Calculators': { brand: 'Generic' },
  'baby/Diapers & Baby Care': { brand: 'Pampers', expiry: '12/2027' },
  'food/Rice, Flour & Grains': { quantity: '10', expiry: '12/2027' },
  'food/Cooking Oil, Sugar & Spices': { quantity: '10', expiry: '12/2027' },
  'food/Meat & Fish': { quantity: '10' },
  'food/Dairy & Eggs': { quantity: '10', expiry: '12/2027' },
  'food/Dates, Honey & Nuts': { quantity: '10' },
  'business/Safes & Lockers': { brand: 'Epson' },
  'business/Shop Fittings & Display': { quantity: '10' },
};
for (const [scope, examples] of Object.entries(expansionFieldExamples)) fieldExamples[scope] = { ...examples, ...fieldExamples[scope] };

export const DEFAULT_TITLE_EXAMPLE = 'Item name and key details';

// Things people also rent out. Each of these asks "For sale or for rent" first (and how often the rent is paid), exactly like the
// commercial property types do; a listing saved before this question existed has no answer and stays a sale.
const RENTABLE_SCOPES = [
  'vehicles/Cars', 'vehicles/SUVs', 'vehicles/Trucks', 'vehicles/Motorcycles', 'vehicles/Bajaj', 'vehicles/Buses', 'vehicles/Boats',
  'vehicles/Pickups & Vans', 'vehicles/Scooters & Electric Bikes',
  'construction/Tools & Equipment', 'construction/Power Tools', 'construction/Construction Machinery', 'construction/Ladders & Scaffolding',
  'agriculture/Farm Equipment', 'agriculture/Tractors', 'sports/Bicycles',
  'business/Office Equipment', 'business/POS & Retail', 'business/Industrial Machinery', 'business/Generators', 'business/Restaurant Equipment', 'business/Solar & Power Backup',
];
export const RENTABLE = new Set(RENTABLE_SCOPES);
for (const scope of RENTABLE_SCOPES) {
  const fields = categoryFields[scope];
  if (fields && !fields.some((f) => f.key === 'offer')) categoryFields[scope] = [{ ...offerField(), requiredForNew: true }, rentPeriodWhenRented(), ...fields];
}

// Brand and model become pickers wherever a catalog exists (data/brandCatalog.ts CATALOG_SCOPES). Still type 'text': validation, publishing and
// listings saved before the picker existed are unchanged.
for (const [scope, set] of Object.entries(CATALOG_SCOPES)) {
  const fields = categoryFields[scope];
  if (!fields) continue;
  categoryFields[scope] = fields.map((f) => (f.key === 'brand' || f.key === 'model') && f.type === 'text' ? { ...f, catalog: { set, role: f.key } } : f);
}

const resolvedFields = new Map<string, CategoryField[]>();

/** The scope key (`category/Subcategory` or bare `category`) whose field list applies, or undefined when the category has no extra fields. */
export function categoryFieldScope(category?: string, subcategory?: string): string | undefined {
  if (!category) return undefined;
  if (subcategory && categoryFields[`${category}/${subcategory}`]) return `${category}/${subcategory}`;
  return categoryFields[category] ? category : undefined;
}

/** Resolves the field set for a category/subcategory, preferring a subcategory-specific override, with each text field's example filled in. */
export function getCategoryFields(category?: string, subcategory?: string): CategoryField[] {
  const scope = categoryFieldScope(category, subcategory);
  if (!category || !scope) return [];
  // Cached per exact category/subcategory: the field list can be shared by every brand of phone, but each brand has its own examples.
  const exact = subcategory ? `${category}/${subcategory}` : category;
  const cached = resolvedFields.get(exact);
  if (cached) return cached;
  const fields = categoryFields[scope].map((f) =>
    f.type === 'text' && !f.placeholder ? { ...f, placeholder: fieldExamples[exact]?.[f.key] ?? fieldExamples[scope]?.[f.key] ?? fieldExamples[category]?.[f.key] } : f
  );
  resolvedFields.set(exact, fields);
  return fields;
}

/**
 * The fields that apply to this listing right now: a field with a `showIf`
 * rule is dropped unless the controlling field has one of the listed values.
 * Validation and publishing both work from this list, so a hidden answer is
 * neither checked nor saved.
 */
export function visibleFields(fields: CategoryField[], attributes: Record<string, string | undefined>): CategoryField[] {
  return fields.filter((f) => {
    if (!f.showIf) return true;
    const controlling = (attributes[f.showIf.key] ?? '').trim();
    // A multi-choice answer ("A, B") shows the field when any ticked choice is listed.
    return f.showIf.equals.includes(controlling) || (controlling.includes(',') && controlling.split(',').some((v) => f.showIf!.equals.includes(v.trim())));
  });
}

/**
 * Edit screens: a listing published before a free-text field became a pick-list may hold a value the list does not offer
 * (for example size "Large" or a typed material). Those stored values stay valid and are kept on save: the seller can
 * keep the old value or choose a new one, instead of the edit being blocked or the value silently dropped.
 */
export function withStoredValues(fields: CategoryField[], stored: Record<string, string | undefined> | undefined): CategoryField[] {
  if (!stored) return fields;
  return fields.map((f) => {
    const raw = (stored[f.key] ?? '').trim();
    if (!raw || (f.type !== 'select' && f.type !== 'multi')) return f;
    const values = f.type === 'multi' ? raw.split(',').map((v) => v.trim()).filter(Boolean) : [raw];
    const extra = values.filter((v) => !f.options?.includes(v) && !f.legacyOptions?.includes(v) && !f.legacyAliases?.[v]); // an alias is rewritten on load, so it is not a separate choice
    return extra.length ? { ...f, legacyOptions: [...(f.legacyOptions ?? []), ...extra] } : f;
  });
}

/**
 * Edit screens: old spellings that mean exactly the same as a current option (gears "Single speed" = "1") are rewritten to the current
 * option before the form opens. Returns the same object when nothing needed rewriting. Values with no exact equivalent ("30+") are left alone.
 */
export function normalizeLegacyValues(fields: CategoryField[], stored: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!stored) return stored;
  let out: Record<string, string> | undefined;
  for (const f of fields) {
    const raw = (stored[f.key] ?? '').trim();
    const to = raw && f.legacyAliases ? f.legacyAliases[raw] : undefined;
    if (to !== undefined) (out ??= { ...stored })[f.key] = to;
  }
  return out ?? stored;
}

/** The fields asked on the details step (everything except the price-step questions). */
export const detailsFields = (fields: CategoryField[]): CategoryField[] => fields.filter((f) => f.step !== 'price');

/** The fields asked beside the price on the price step. */
export const priceStepFields = (fields: CategoryField[]): CategoryField[] => fields.filter((f) => f.step === 'price');

/** The title example key a category/subcategory resolves to (the key of titleExamples), if it has one. */
export function titleExampleKey(category?: string, subcategory?: string): string | undefined {
  if (!category) return undefined;
  if (subcategory && titleExamples[`${category}/${subcategory}`]) return `${category}/${subcategory}`;
  return titleExamples[category] ? category : undefined;
}

/** English title example (no "e.g." prefix) for a category/subcategory. */
export function getTitleExample(category?: string, subcategory?: string): string {
  const key = titleExampleKey(category, subcategory);
  return key ? titleExamples[key] : DEFAULT_TITLE_EXAMPLE;
}

/** English title placeholder with its "e.g." prefix — used by the web sell page; mobile builds this from the translated example. */
export function getTitlePlaceholder(category?: string, subcategory?: string): string {
  return `e.g. ${getTitleExample(category, subcategory)}`;
}

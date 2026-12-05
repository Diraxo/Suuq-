import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { categories } from '../data/categories';
import { categories as webCategories } from '../web/src/lib/categories';
import { getCategoryFields, titleExamples, getTitleExample, visibleFields, withStoredValues } from '../data/categoryFields';
import { validateAttributes, numericRuleFor, sanitizeAttributes } from '../data/sellRules';
import { catalogBrands } from '../data/brandCatalog';


// Every category and subcategory the live apps shipped before the marketplace category expansion. Listings store these names, so none may ever be renamed or removed.
export const ORIGINAL_SUBCATEGORIES: Record<string, string[]> = {
  vehicles: [
    "Cars",
    "SUVs",
    "Trucks",
    "Motorcycles",
    "Bajaj",
    "Spare Parts",
    "Buses",
    "Boats"
  ],
  phones: [
    "iPhone",
    "Samsung",
    "Tecno",
    "Infinix",
    "Xiaomi",
    "Nokia",
    "Huawei",
    "Oppo",
    "Vivo",
    "Itel",
    "Realme",
    "Accessories"
  ],
  electronics: [
    "TVs",
    "Laptops",
    "Desktop Computers",
    "Computer Accessories",
    "Computer Parts",
    "Cameras",
    "Gaming",
    "Speakers",
    "Audio & Microphones",
    "Tablets",
    "Printers & Scanners",
    "Networking & Security"
  ],
  fashion: [
    "Men",
    "Women",
    "Kids",
    "Shoes",
    "Watches",
    "Bags",
    "Jewelry"
  ],
  property: [
    "House for Sale",
    "House for Rent",
    "Apartment for Sale",
    "Apartment for Rent",
    "Single Room for Rent",
    "Land",
    "Shop",
    "Office",
    "Commercial Property",
    "Warehouse",
    "Guest House / Villa"
  ],
  jobs: [
    "Hotel Jobs",
    "Restaurant Jobs",
    "Office Jobs",
    "Construction Jobs",
    "Driver Jobs",
    "Cleaner Jobs",
    "Healthcare Jobs",
    "Education Jobs",
    "Security Jobs",
    "NGO Jobs",
    "Sales & Marketing Jobs",
    "Other Jobs"
  ],
  services: [
    "Electrician",
    "Plumber",
    "Painter",
    "Cleaning",
    "Internet",
    "Transport",
    "Mechanic",
    "IT",
    "Tutor",
    "Salon",
    "Solar Installation",
    "Generator Repair",
    "Photography",
    "Appliance Repair",
    "Construction & Maintenance",
    "Graphic Design",
    "Video Production",
    "Delivery & Courier",
    "Moving & Logistics",
    "Events & Catering",
    "Business Services",
    "Other Services"
  ],
  animals: [
    "Pets",
    "Livestock",
    "Birds",
    "Poultry",
    "Fish & Aquarium"
  ],
  furniture: [
    "Sofas",
    "Beds",
    "Tables & Chairs",
    "Wardrobes",
    "Office Furniture",
    "Outdoor Furniture"
  ],
  kitchen: [
    "Cookware",
    "Appliances",
    "Utensils",
    "Storage",
    "Bakeware"
  ],
  construction: [
    "Building Materials",
    "Tools & Equipment",
    "Cement & Blocks",
    "Electrical Supplies",
    "Plumbing Supplies",
    "Roofing",
    "Steel & Metal Works"
  ],
  agriculture: [
    "Livestock",
    "Seeds & Crops",
    "Farm Equipment",
    "Irrigation",
    "Poultry Equipment",
    "Greenhouse & Nursery"
  ],
  beauty: [
    "Skincare",
    "Makeup",
    "Haircare",
    "Fragrances",
    "Nails",
    "Traditional & Henna"
  ],
  sports: [
    "Fitness Equipment",
    "Team Sports",
    "Outdoor & Camping",
    "Bicycles",
    "Swimming",
    "Running & Athletics"
  ],
  books: [
    "Textbooks",
    "Novels",
    "Religious Books",
    "Children's Books",
    "University & Exam Prep"
  ],
  baby: [
    "Baby Gear",
    "Clothing",
    "Toys",
    "Feeding",
    "Baby Safety"
  ],
  food: [
    "Groceries",
    "Beverages",
    "Snacks",
    "Bakery",
    "Fruits & Vegetables",
    "Frozen Foods"
  ],
  business: [
    "Office Equipment",
    "POS & Retail",
    "Industrial Machinery",
    "Generators",
    "Restaurant Equipment",
    "Solar & Power Backup"
  ]
};

test('nothing the live apps already ship was renamed or removed', () => {
  for (const [id, subs] of Object.entries(ORIGINAL_SUBCATEGORIES)) {
    const now = categories.find((c) => c.id === id);
    assert.ok(now, `category ${id} is gone`);
    const names = new Set((now!.subcategories ?? []).map((s) => s.name));
    for (const s of subs) assert.ok(names.has(s), `${id}/${s} was removed or renamed — existing listings store this name`);
  }
});

test('the marketplace categories the shop owners expect all exist', () => {
  const ids = categories.map((c) => c.id);
  for (const id of ['electrical', 'appliances', 'fashion', 'beauty', 'electronics', 'construction', 'furniture', 'vehicles', 'property', 'sports', 'business', 'baby', 'agriculture', 'food', 'books', 'services']) assert.ok(ids.includes(id), id);
  const subs = (id: string) => (categories.find((c) => c.id === id)!.subcategories ?? []).map((s) => s.name);
  assert.deepEqual(['Doors & Frames', 'Windows & Glass', 'Locks & Door Hardware', 'Tiles & Flooring', 'Paints & Coatings', 'Water Pumps & Tanks', 'Hand Tools', 'Power Tools', 'Measuring & Testing Tools', 'Hardware & Fasteners', 'Construction Machinery'].filter((s) => !subs('construction').includes(s)), []);
  assert.deepEqual(['Light Bulbs & LED Lights', 'Chandeliers & Ceiling Lights', 'Cables & Wires', 'Switches & Sockets', 'Circuit Breakers & Distribution Boards'].filter((s) => !subs('electrical').includes(s)), []);
  assert.deepEqual(['Refrigerators & Freezers', 'Washing Machines & Dryers', 'Air Conditioners', 'Fans & Heaters', 'Microwaves'].filter((s) => !subs('appliances').includes(s)), []);
  assert.deepEqual(['Mattresses', 'Curtains & Blinds', 'Carpets & Rugs', 'Kitchen Cabinets'].filter((s) => !subs('furniture').includes(s)), []);
});

test('mobile and web list the same categories, in the same order', () => {
  assert.deepEqual(webCategories.map((c) => c.id), categories.map((c) => c.id));
});

test('every subcategory has a title example of its own and its own field list', () => {
  for (const c of categories) {
    for (const s of c.subcategories ?? []) {
      const scope = `${c.id}/${s.name}`;
      assert.ok(titleExamples[scope], `${scope} has no title example`);
      assert.ok(getCategoryFields(c.id, s.name).length > 0, `${scope} has no fields`);
      assert.equal(getTitleExample(c.id, s.name), titleExamples[scope]);
    }
  }
});

// A seller must be able to publish by choosing from lists alone: fill every required answer with the first choice (or a plain
// brand/model/year) and the listing has to validate.
test('every subcategory can be filled in by picking from lists (nothing needs a long typed answer)', () => {
  for (const c of categories) {
    if (c.id === 'jobs') continue; // job posts are written by the employer
    for (const s of c.subcategories ?? []) {
      const fields = getCategoryFields(c.id, s.name);
      const attrs: Record<string, string> = {};
      // answering one question can reveal the next (what is rented -> bedrooms), so fill the visible questions until nothing new appears
      for (let pass = 0; pass < 4; pass++) {
        for (const f of visibleFields(fields, attrs)) {
          if (attrs[f.key] || !(f.required || f.requiredForNew)) continue;
          if (f.type === 'select' || f.type === 'multi') attrs[f.key] = f.options![0];
          else if (f.type === 'year') attrs[f.key] = String(new Date().getFullYear());
          else attrs[f.key] = numericRuleFor(f) ? String(numericRuleFor(f)!.min) : 'Toyota';
        }
      }
      // visible-only fields that became required through a rule are covered by validateAttributes itself
      const errors = validateAttributes(fields, attrs, new Date(), true);
      const blocking = Object.entries(errors).filter(([k]) => !['address', 'priceUnit'].includes(k));
      assert.deepEqual(blocking, [], `${c.id}/${s.name}`);
    }
  }
});

test('typed answers are only used where no fixed list can exist', () => {
  // Free text is kept for: brand/model (picked from a catalog when one exists), quantity and numbers, dates, names and addresses.
  const ALLOWED_TEXT = new Set(['brand', 'model', 'quantity', 'setPieces', 'mileage', 'engineSize', 'engineCC', 'battery', 'size', 'floor', 'dimensions', 'weight', 'expiry', 'freshDate', 'shade', 'author', 'compatibleModel', 'capacity', 'lengthMeters', 'ceilingHeight', 'address', 'landmark', 'neighborhood', 'company', 'salary', 'experience', 'providerName', 'serviceArea', 'subjects', 'routes', 'serviceCapacity', 'deliveryAreas', 'deliveryTime', 'supportedCapacity', 'voltage', 'weightCapacity', 'age', 'volume', 'seats', 'doors', 'subject', 'size', 'unit']);
  const offenders: string[] = [];
  for (const c of categories) {
    if (c.id === 'jobs') continue;
    for (const s of c.subcategories ?? []) {
      for (const f of getCategoryFields(c.id, s.name)) if (f.type === 'text' && !ALLOWED_TEXT.has(f.key)) offenders.push(`${c.id}/${s.name} › ${f.key}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('brand pickers exist wherever shops sell branded goods', () => {
  for (const scope of ['fashion/Shoes', 'fashion/Watches', 'appliances/Refrigerators & Freezers', 'appliances/Air Conditioners', 'construction/Power Tools', 'construction/Paints & Coatings', 'business/Generators', 'business/Solar & Power Backup', 'vehicles/Tires & Wheels', 'beauty/Fragrances', 'sports/Gym Machines']) {
    const [cid, sub] = scope.split('/');
    const brand = getCategoryFields(cid, sub).find((f) => f.key === 'brand');
    assert.ok(brand?.catalog, `${scope} has no brand picker`);
    assert.ok(catalogBrands(brand!.catalog!.set).all.length >= 10, `${scope} brand list is short`);
  }
});

// Migration 0049 makes the database refuse any listing whose attribute under one of these keys is not a plain number. A pick-list stores
// text such as "220 V" or "120 kg", so no pick-list may ever reuse one of these keys.
test('no pick-list reuses an attribute key the database only accepts as a number', () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', '..', 'supabase', 'migrations', '0049_sell_server_validation.sql'), 'utf8');
  const keys = [...sql.matchAll(/"(\w+)":\s*\[/g)].map((m) => m[1]);
  assert.ok(keys.includes('voltage') && keys.includes('weightCapacity') && keys.length >= 8, 'the database rule list was found');
  for (const c of categories) {
    for (const s of c.subcategories ?? []) {
      for (const f of getCategoryFields(c.id, s.name)) {
        if (!keys.includes(f.key) || f.type === 'text') continue;
        // A pick-list is fine only when every choice is itself a plain whole number (gears: 1, 3, 6 ...).
        const plain = f.type === 'select' && (f.options ?? []).every((o) => /^[0-9]+$/.test(o));
        if (!plain) assert.fail(`${c.id}/${s.name}: "${f.key}" is a ${f.type} field but the database only accepts a number there`);
      }
    }
  }
});

// A listing published while a field was still free text can hold a value the new pick-list does not offer. Editing it must neither
// block saving nor drop the value.
test('old free-text values stay valid and are kept when an old listing is edited', () => {
  const fields = getCategoryFields('food', 'Rice, Flour & Grains');
  const old = { itemType: 'Pilau rice', quantity: '10' };
  assert.ok(validateAttributes(fields, old)['itemType'], 'the plain schema rejects an unlisted value');
  const kept = withStoredValues(fields, old);
  assert.equal(validateAttributes(kept, old)['itemType'], undefined);
  assert.equal(sanitizeAttributes(kept, old).itemType, 'Pilau rice');
  assert.equal(withStoredValues(fields, undefined), fields);
});

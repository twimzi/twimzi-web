-- Dedicated product taxonomy for the business product catalogue.
-- Keep the existing products.category_id (business taxonomy) untouched.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS product_category_id uuid
  REFERENCES public.product_categories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS products_product_category_id_idx
  ON public.products(product_category_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS product_categories_active_slug_uidx
  ON public.product_categories(slug)
  WHERE deleted_at IS NULL AND slug IS NOT NULL;

ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read active product categories" ON public.product_categories;
CREATE POLICY "Anyone can read active product categories"
  ON public.product_categories FOR SELECT TO anon, authenticated
  USING (is_active = true AND deleted_at IS NULL);

GRANT SELECT ON public.product_categories TO anon, authenticated;

-- Top-level product catalogue departments.
INSERT INTO public.product_categories (category_name, slug, description, display_order, is_active)
VALUES
('Agriculture & Farm Machinery','agriculture-farm-machinery','Agricultural machinery, implements, irrigation and farming supplies.',10,true),
('Industrial Machinery & Equipment','industrial-machinery-equipment','Production machinery, industrial equipment and machine components.',20,true),
('Automotive Parts & Accessories','automotive-parts-accessories-products','Vehicle parts, accessories, tyres and workshop equipment.',30,true),
('Electrical & Electronics','electrical-electronics-products','Electrical equipment, components, appliances and electronic devices.',40,true),
('Construction & Building Materials','construction-building-materials','Construction machinery, building materials, tools and fittings.',50,true),
('Textiles, Fabrics & Garments','textiles-fabrics-garments','Textile raw materials, fabrics, apparel and accessories.',60,true),
('Food, Beverages & Agro Products','food-beverages-agro-products','Food ingredients, processed foods, beverages and agricultural commodities.',70,true),
('Chemicals & Pharmaceuticals','chemicals-pharmaceuticals-products','Industrial chemicals, speciality chemicals and pharmaceutical products.',80,true),
('Packaging, Printing & Paper','packaging-printing-paper','Packaging materials, printing supplies and paper products.',90,true),
('Home, Kitchen & Lifestyle','home-kitchen-lifestyle','Furniture, homeware, kitchenware and lifestyle products.',100,true),
('Beauty, Personal Care & Cosmetics','beauty-personal-care-cosmetics','Cosmetics, skincare, haircare and personal care products.',110,true),
('Medical, Hospital & Laboratory Supplies','medical-hospital-lab-supplies','Medical devices, hospital consumables and laboratory equipment.',120,true),
('IT, Telecom & Office Equipment','it-telecom-office-equipment','Computers, networking, telecom and office equipment.',130,true),
('Safety, Security & Cleaning Supplies','safety-security-cleaning-supplies','PPE, safety products, security systems and cleaning supplies.',140,true),
('Sports, Toys & Recreation','sports-toys-recreation','Sports goods, fitness equipment, toys and recreational products.',150,true)
ON CONFLICT (slug) WHERE deleted_at IS NULL AND slug IS NOT NULL DO NOTHING;

-- Second-level categories.
WITH seed(parent_slug, category_name, slug, display_order) AS (VALUES
('agriculture-farm-machinery','Tractors & Power Tillers','tractors-power-tillers',10),
('agriculture-farm-machinery','Tractor Implements & Attachments','tractor-implements-attachments',20),
('agriculture-farm-machinery','Harvesting & Post-Harvest Machinery','harvesting-post-harvest-machinery',30),
('agriculture-farm-machinery','Agricultural Irrigation Equipment','agricultural-irrigation-equipment',40),
('agriculture-farm-machinery','Seeds, Fertilizers & Crop Protection','seeds-fertilizers-crop-protection',50),
('industrial-machinery-equipment','Machine Tools & Metalworking','machine-tools-metalworking',10),
('industrial-machinery-equipment','Pumps, Motors & Compressors','pumps-motors-compressors',20),
('industrial-machinery-equipment','Material Handling & Lifting','material-handling-lifting',30),
('industrial-machinery-equipment','Industrial Automation & Robotics','industrial-automation-robotics',40),
('industrial-machinery-equipment','Machine Parts & Spare Parts','industrial-machine-parts-spares',50),
('automotive-parts-accessories-products','Two-Wheeler Parts','two-wheeler-parts',10),
('automotive-parts-accessories-products','Car & Commercial Vehicle Parts','car-commercial-vehicle-parts',20),
('automotive-parts-accessories-products','Tyres, Batteries & Lubricants','tyres-batteries-lubricants',30),
('electrical-electronics-products','Electrical Switchgear & Cables','electrical-switchgear-cables',10),
('electrical-electronics-products','Motors, Generators & Transformers','motors-generators-transformers',20),
('electrical-electronics-products','Lighting & LED Products','lighting-led-products',30),
('electrical-electronics-products','Electronic Components','electronic-components-products',40),
('construction-building-materials','Construction Machinery','construction-machinery-products',10),
('construction-building-materials','Cement, Steel & Structural Materials','cement-steel-structural-materials',20),
('construction-building-materials','Tiles, Stone & Surface Materials','tiles-stone-surface-materials',30),
('construction-building-materials','Pipes, Plumbing & Sanitaryware','pipes-plumbing-sanitaryware',40),
('textiles-fabrics-garments','Raw Textiles & Yarns','raw-textiles-yarns',10),
('textiles-fabrics-garments','Woven & Knitted Fabrics','woven-knitted-fabrics',20),
('textiles-fabrics-garments','Readymade Garments','readymade-garments-products',30),
('textiles-fabrics-garments','Home Textiles','home-textiles-products',40),
('food-beverages-agro-products','Grains, Pulses & Oilseeds','grains-pulses-oilseeds',10),
('food-beverages-agro-products','Spices, Herbs & Seasonings','spices-herbs-seasonings',20),
('food-beverages-agro-products','Processed & Packaged Foods','processed-packaged-foods',30),
('food-beverages-agro-products','Dairy & Beverage Products','dairy-beverage-products',40),
('chemicals-pharmaceuticals-products','Industrial & Bulk Chemicals','industrial-bulk-chemicals',10),
('chemicals-pharmaceuticals-products','Paints, Coatings & Adhesives','paints-coatings-adhesives',20),
('chemicals-pharmaceuticals-products','Pharmaceutical Formulations','pharmaceutical-formulations',30),
('packaging-printing-paper','Packaging Containers & Materials','packaging-containers-materials',10),
('packaging-printing-paper','Printing Machinery & Consumables','printing-machinery-consumables',20),
('home-kitchen-lifestyle','Furniture & Furnishings','furniture-furnishings-products',10),
('home-kitchen-lifestyle','Kitchenware & Appliances','kitchenware-appliances-products',20),
('beauty-personal-care-cosmetics','Skincare & Haircare','skincare-haircare-products',10),
('beauty-personal-care-cosmetics','Makeup & Personal Grooming','makeup-personal-grooming-products',20),
('medical-hospital-lab-supplies','Medical Devices & Diagnostic Equipment','medical-devices-diagnostic-equipment',10),
('medical-hospital-lab-supplies','Hospital & Surgical Consumables','hospital-surgical-consumables',20),
('it-telecom-office-equipment','Computers & Peripherals','computers-peripherals-products',10),
('it-telecom-office-equipment','Networking & Telecom Equipment','networking-telecom-equipment',20),
('safety-security-cleaning-supplies','Personal Protective Equipment','personal-protective-equipment',10),
('safety-security-cleaning-supplies','CCTV & Access Control','cctv-access-control-products',20),
('safety-security-cleaning-supplies','Industrial & Commercial Cleaning','industrial-commercial-cleaning',30),
('sports-toys-recreation','Sports & Fitness Equipment','sports-fitness-equipment',10),
('sports-toys-recreation','Toys, Games & Outdoor Recreation','toys-games-outdoor-recreation',20)
)
INSERT INTO public.product_categories (parent_category_id, category_name, slug, display_order, is_active)
SELECT p.id, s.category_name, s.slug, s.display_order, true
FROM seed s JOIN public.product_categories p ON p.slug = s.parent_slug AND p.deleted_at IS NULL
WHERE NOT EXISTS (SELECT 1 FROM public.product_categories x WHERE x.slug=s.slug AND x.deleted_at IS NULL);

-- Third-level product types for common B2B searches.
WITH seed(parent_slug, category_name, slug, display_order) AS (VALUES
('tractor-implements-attachments','Rotavators & Rotary Tillers','rotavators-rotary-tillers',10),
('tractor-implements-attachments','Rotavator Blades & Tines','rotavator-blades-tines',20),
('tractor-implements-attachments','Cultivators & Harrows','cultivators-harrows',30),
('tractor-implements-attachments','Seed Drills & Planters','seed-drills-planters',40),
('tractor-implements-attachments','Ploughs & Land Levellers','ploughs-land-levellers',50),
('tractors-power-tillers','Tractors','tractors',10),
('tractors-power-tillers','Power Tillers','power-tillers',20),
('harvesting-post-harvest-machinery','Combine Harvesters','combine-harvesters',10),
('harvesting-post-harvest-machinery','Threshers & Reapers','threshers-reapers',20),
('agricultural-irrigation-equipment','Drip & Sprinkler Irrigation','drip-sprinkler-irrigation',10),
('agricultural-irrigation-equipment','Agricultural Water Pumps','agricultural-water-pumps',20),
('machine-tools-metalworking','CNC Machines','cnc-machines',10),
('machine-tools-metalworking','Lathe & Milling Machines','lathe-milling-machines',20),
('machine-tools-metalworking','Welding Machines','welding-machines',30),
('pumps-motors-compressors','Industrial Water Pumps','industrial-water-pumps',10),
('pumps-motors-compressors','Electric Motors','electric-motors',20),
('pumps-motors-compressors','Air Compressors','air-compressors',30),
('industrial-machine-parts-spares','Bearings & Bushes','bearings-bushes',10),
('industrial-machine-parts-spares','Gears, Shafts & Couplings','gears-shafts-couplings',20),
('industrial-machine-parts-spares','Belts, Chains & Sprockets','belts-chains-sprockets',30),
('two-wheeler-parts','Motorcycle Spare Parts','motorcycle-spare-parts',10),
('car-commercial-vehicle-parts','Engine & Transmission Parts','engine-transmission-parts',10),
('tyres-batteries-lubricants','Automotive Batteries','automotive-batteries',10),
('tyres-batteries-lubricants','Vehicle Tyres & Tubes','vehicle-tyres-tubes',20),
('electrical-switchgear-cables','Wires & Power Cables','wires-power-cables',10),
('electrical-switchgear-cables','Circuit Breakers & Switches','circuit-breakers-switches',20),
('motors-generators-transformers','Diesel Generators','diesel-generators',10),
('lighting-led-products','LED Bulbs, Lights & Fixtures','led-bulbs-lights-fixtures',10),
('construction-machinery-products','Concrete Mixers & Batching Plants','concrete-mixers-batching-plants',10),
('construction-machinery-products','Earthmoving & Road Construction Equipment','earthmoving-road-equipment',20),
('cement-steel-structural-materials','TMT Bars & Structural Steel','tmt-bars-structural-steel',10),
('pipes-plumbing-sanitaryware','PVC, HDPE & CPVC Pipes','pvc-hdpe-cpvc-pipes',10),
('raw-textiles-yarns','Cotton Yarn','cotton-yarn',10),
('raw-textiles-yarns','Polyester & Synthetic Yarn','polyester-synthetic-yarn',20),
('woven-knitted-fabrics','Cotton Fabric','cotton-fabric',10),
('woven-knitted-fabrics','Denim & Knitted Fabric','denim-knitted-fabric',20),
('readymade-garments-products','T-Shirts & Polo Shirts','tshirts-polo-shirts',10),
('readymade-garments-products','Shirts, Trousers & Uniforms','shirts-trousers-uniforms',20),
('home-textiles-products','Bedsheets & Bed Linen','bedsheets-bed-linen',10),
('home-textiles-products','Curtains & Upholstery Fabric','curtains-upholstery-fabric',20),
('grains-pulses-oilseeds','Rice, Wheat & Flour','rice-wheat-flour',10),
('grains-pulses-oilseeds','Pulses & Lentils','pulses-lentils',20),
('spices-herbs-seasonings','Whole & Ground Spices','whole-ground-spices',10),
('packaging-containers-materials','Corrugated Boxes & Cartons','corrugated-boxes-cartons',10),
('packaging-containers-materials','Plastic & Flexible Packaging','plastic-flexible-packaging',20),
('furniture-furnishings-products','Office & Commercial Furniture','office-commercial-furniture',10),
('kitchenware-appliances-products','Commercial Kitchen Equipment','commercial-kitchen-equipment',10),
('skincare-haircare-products','Skin Care Products','skin-care-products',10),
('skincare-haircare-products','Shampoo & Hair Care Products','shampoo-hair-care-products',20),
('computers-peripherals-products','Laptops & Desktop Computers','laptops-desktop-computers',10),
('networking-telecom-equipment','Routers, Switches & Network Devices','routers-switches-network-devices',10),
('personal-protective-equipment','Safety Shoes, Helmets & Gloves','safety-shoes-helmets-gloves',10),
('cctv-access-control-products','CCTV Cameras & DVR Systems','cctv-cameras-dvr-systems',10),
('sports-fitness-equipment','Gym & Fitness Equipment','gym-fitness-equipment',10)
)
INSERT INTO public.product_categories (parent_category_id, category_name, slug, display_order, is_active)
SELECT p.id, s.category_name, s.slug, s.display_order, true
FROM seed s JOIN public.product_categories p ON p.slug = s.parent_slug AND p.deleted_at IS NULL
WHERE NOT EXISTS (SELECT 1 FROM public.product_categories x WHERE x.slug=s.slug AND x.deleted_at IS NULL);

NOTIFY pgrst, 'reload schema';

-- Refine category inference and reconcile existing Twimzi business category assignments.
-- Classification uses specific business intent before broad terms to avoid false positives.

create or replace function public.infer_business_category_id(
  p_business_name text,
  p_description text,
  p_business_type text,
  p_keywords text[] default null
)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_text text := lower(concat_ws(' ', p_business_name, p_description, p_business_type, array_to_string(p_keywords, ' ')));
  v_code text;
  v_id uuid;
begin
  v_code := case
    -- Specific profile signals that were previously missed.
    when v_text ~ '(cosmetics|cosmetic products|beauty products brand)' then 'BEAUTY'
    when v_text ~ '(fertility clinic|fertility specialist|fertility doctor|fertility centre|fertility center|fertility)' then 'HOSPITALS_CLINICS'
    when v_text ~ '(truck yard security|security solutions|security surveillance|cctv|video analytics security)' then 'SECURITY'
    when v_text ~ '(fertility clinic|fertility specialist|fertility doctor|reproductive medicine)' then 'HOSPITALS_CLINICS'
    when v_text ~ '(touch and intimacy expert|relationship coach|intimacy coach|couples coaching|personal development)' then 'WELLNESS_COACHING'
    when v_text ~ '(shared inbox software|workflow software|request management platform|team inbox|accountable requests|inquiry management platform)' then 'IT_SOFTWARE'
    when v_text ~ '(non.?banking financial company|nbfc|capital services|consumer finance|vehicle finance|fixed deposits)' then 'FINANCE_ADVISORY'
    when v_text ~ '(ai.?powered seo platform|seo platform|seo tools|keyword research tool|rank tracking tool|website audit tool)' then 'IT_SOFTWARE'
    when v_text ~ '(self.?drive rental|rental cars|car rental)' then 'CAR_RENTAL'
    when v_text ~ '(car services|car servicing|car repair|automotive repair|vehicle maintenance)' then 'AUTO_REPAIR'
    when v_text ~ '(veterans of america|veterans organisation|veterans organization|non.?profit|charity|community organisation|community organization)' then 'NONPROFIT_COMMUNITY'
    -- Prioritize explicit training institutes over topics mentioned in course catalogues.
    when v_text ~ '(training institute|professional training|coaching institute|skill development|vocational training|chess academy|tuition|tutoring)' then 'TRAINING'
    when v_text ~ '(hospitality consultancy|hospitality consultant|hospitality businesses|hotel operations consultant)' then 'RESEARCH_CONSULTING'
    -- Prioritize business service models and concrete supply/contractor intent.
    when v_text ~ '(directory submission|directory listing service|submits?.{0,50}director|product listing distribution|startup launch service|digital marketing|seo services|ppc services|social media marketing)' then 'DIGITAL_MARKETING'
    when v_text ~ '(cleaning supplies|janitorial supplies|hygiene products|washroom supplies|paper products|bulk cleaning products|commercial cleaning products)' then 'B2B_DISTRIBUTION'
    when v_text ~ '(concrete cutting|core drilling|ready mix concrete|concrete pumping|civil contractor|building contractor|infrastructure contractor|land clearing|forestry mulching|excavating|demolition contractor|tree removal)' then 'CONSTRUCTION'
    -- Digital products and platforms
    when v_text ~ '(saas|software as a service|software development|website development|web design|web hosting|cloud hosting|domain registration|mobile app development|app development|software testing|app testing|closed testing|beta testing|it solutions|cyber.?security|crm platform|hrms software|human resource management system|learning management system|lms software|api integration|technology platform|online utility|image.{0,12}(resize|compress|convert)|seo tools platform)' then 'IT_SOFTWARE'
    when v_text ~ '(digital marketing agency|marketing agency|seo agency|social media marketing agency|advertising agency|performance marketing|google ads|meta ads|ppc services|branding agency|marketing services|local seo|media buying)' then 'DIGITAL_MARKETING'
    when v_text ~ '(auction discovery|auction platform|online marketplace|e.?commerce marketplace|marketplace platform)' then 'AUCTION_MARKETPLACES'
    when v_text ~ '(fulfillment|fulfilment|third.?party logistics|\m3pl\M|warehouse management|pick and pack|inventory management service)' then 'B2B_DISTRIBUTION'

    -- Health specialisms before generic clinic/health terms
    when v_text ~ '(psycholog|psychotherap|mental health|trauma therap|grief therap|counsel(l)?ing psychologist|psychiatr)' then 'MENTAL_WELLNESS'
    when v_text ~ '(dentist|dental clinic|orthodont|oral surgeon|oral healthcare)' then 'DENTAL'
    when v_text ~ '(diagnostic lab|pathology|dna test|laboratory testing|medical testing|radiology lab|imaging center|mri scan|ct scan)' then 'DIAGNOSTICS'
    when v_text ~ '(optical|optometrist|ophthalmolog|eyewear|vision care|eye specialist|eye testing|cataract surgery|glaucoma treatment)' then 'OPTICAL'
    when v_text ~ '(veterinar|animal health|cattle feed|poultry feed|pet health|animal feed supplement|livestock)' then 'VETERINARY'
    when v_text ~ '(medical equipment|medical device|surgical instrument|hospital equipment|patient.?care equipment)' then 'MEDICAL_DEVICES'
    when v_text ~ '(beauty salon|salon|spa|beauty clinic|makeup artist|make.?up artist|laser hair removal|aesthetic treatment|skin care clinic|hair studio|cosmetolog)' then 'SALON_BEAUTY'
    when v_text ~ '(\\mhospitals?\\M|medical clinic|doctor|physician|gynecolog|surgeon|fertility clinic|healthcare provider|telehealth|medical practice|neurolog|spine care|cardiology|dermatolog)' then 'HOSPITALS_CLINICS'
    when v_text ~ '(pharmaceutical manufacturer|pharma manufacturer|drug manufacturer|medicine manufacturer|active pharmaceutical ingredient|\mapi\M intermediates|bulk drug|drug formulation)' then 'PHARMA'

    -- Education and professional services
    when v_text ~ '(study abroad|overseas education|immigration consultant|visa consultant|student visa|foreign education|university application|international education consultancy)' then 'TRAVEL_EDUCATION'
    when v_text ~ '(school|college|university|formal education institution|educational institution|academic institution)' then 'SCHOOLS_COLLEGES'
    when v_text ~ '(training institute|professional training|coaching institute|skill development|certification course|vocational training|chess academy|tuition|tutoring)' then 'TRAINING'
    when v_text ~ '(chartered accountant|\mca firm\M|accounting services|audit firm|gst consultant|tax advisory|financial advisory|investment advisory|insurance agency|wealth management|financial planning|fiduciary|retirement planning|capital markets|business valuation)' then 'FINANCE_ADVISORY'
    when v_text ~ '(law firm|advocate|legal services|lawyer|legal case|apostille|attestation|embassy legalization|document verification|compliance certification|regulatory compliance|quality certification|\mgdp\M certification)' then 'LEGAL'
    when v_text ~ '(recruitment agency|staffing|hr consultancy|manpower|recruitment services|job posting service)' then 'HR_RECRUITMENT'
    when v_text ~ '(market research|business consulting|management consulting|strategy consulting|research consultancy|risk advisory|due diligence|forensic consulting)' then 'RESEARCH_CONSULTING'
    when v_text ~ '(photography|video production|film production|media production|animation studio|short films|content production|video studio)' then 'MEDIA_PRODUCTION'
    when v_text ~ '(personal development|relationship coach|wellness coach|fitness centre|fitness center|gym|yoga studio|zumba|personal trainer|fitness training)' then 'WELLNESS_COACHING'

    -- Agriculture, industrial and manufacturing
    when v_text ~ '(agricultural machinery|farm equipment|tractor parts|rotavator|power weeder|cultivator|harvester|agri equipment|agro machinery|farm implement)' then 'AGRI_MACHINERY'
    when v_text ~ '(agriculture|organic farming|seeds|fertili[sz]er|pesticide|crop protection|farm input|agronom)' then 'AGRICULTURE'
    when v_text ~ '(automotive parts|auto parts|car accessories|bike accessories|tractor spare|vehicle spare parts)' then 'AUTO_PARTS'
    when v_text ~ '(alloy wheel|car repair|auto repair|automotive repair|car workshop|bike workshop|vehicle servicing|car servicing|washing machine repair|appliance repair)' then 'AUTO_REPAIR'
    when v_text ~ '(taxi|cab service|car rental|self.?drive rental|airport transfer|chauffeur|outstation cab|travel transport)' then 'CAR_RENTAL'
    when v_text ~ '(chemical manufacturer|specialty chemicals|industrial chemicals|chemical supplier|engineering plastics|polymer compounds|nylon plastic|paint manufacturer|coating manufacturer|cleaning chemical manufacturer)' then 'CHEMICALS'
    when v_text ~ '(packaging|printing press|label printing|carton manufacturer|flexible film)' then 'PACKAGING'
    when v_text ~ '(industrial fastener|engineering works|machine shop|precision machining|metal fabrication|industrial manufacturing|nuts and bolts|moulding dies|sheet metal dies|pump manufacturer|motor manufacturer|industrial equipment|machinery manufacturer|inflatable tent manufacturer|inflatable structures|event structures)' then 'ENGINEERING'
    when v_text ~ '(textile|fabric|silk pillow|home furnishing|garment manufacturing|hosiery|knitwear|carpet manufacturer|rug manufacturer)' then 'TEXTILES'
    when v_text ~ '(handicraft|handmade gifts|resin art|home decor|home décor|gift shop|decorative items|handcrafted rugs|carpets|area rugs)' then 'HANDICRAFTS_GIFTS'
    when v_text ~ '(food manufacturer|food products manufacturer|food processing|snack manufacturer|beverage manufacturer|juice manufacturer|juice pulp|dairy products manufacturer|ghee|peanut butter|almond butter|cold.?pressed oil|dehydrated onion|spice manufacturer|whisky|distillery|packaged food|sea buckthorn)' then 'FOOD_MANUFACTURING'

    -- Local services, commerce and hospitality
    when v_text ~ '(security service|cctv|surveillance|alarm system|access control|video analytics security|guarding service)' then 'SECURITY'
    when v_text ~ '(cleaning service|house cleaning|office cleaning|commercial cleaning contractor|janitorial cleaning service|deep cleaning)' then 'CLEANING SERVICES'
    when v_text ~ '(cleaning supplies|janitorial supplies|hygiene products|washroom supplies|paper products|bulk cleaning products)' then 'B2B_DISTRIBUTION'
    when v_text ~ '(construction company|civil contractor|building contractor|infrastructure contractor|concrete cutting|core drilling|land clearing|forestry mulching|excavating|demolition contractor|tree removal)' then 'CONSTRUCTION'
    when v_text ~ '(interior design|home renovation|plumbing|electrical repair|window installation|door installation|impact windows|impact doors|home improvement|hvac|landscape maintenance|lawn care|mowing|edging|weeding|yard cleanup|packers and movers|household shifting|relocation service|home nursing|in.?home care|senior care|caregiver)' then 'HOME_REPAIR'
    when v_text ~ '(restaurant|cafe|food outlet|dine.?in|cloud kitchen|eatery|catering)' then 'RESTAURANTS'
    when v_text ~ '(grocery|supermarket|provision store|food retail|kirana)' then 'GROCERY'
    when v_text ~ '(\\mhotel\\M|\\mhotels\\M|resort|guest house|homestay|villa rental|holiday accommodation)' then 'HOSPITALITY'
    when v_text ~ '(wholesale|distributor|distribution company|bulk supplier|trading company|exporter|importer|commercial supplier|product supplier|supply company)' then 'B2B_DISTRIBUTION'
    when v_text ~ '(retail store|online store|ecommerce store|e-commerce store|shop|retailer|home appliance|cookware|kitchen appliance)' then 'GENERAL_RETAIL'
    when v_text ~ '(jeweller|jewellery|jewelry|diamond|gold ornaments|lab-grown diamond)' then 'JEWELLERY'
    when v_text ~ '(gymwear|clothing|apparel|garment|fashion wear|kids wear|baby clothes|boutique|ethnic wear)' then 'APPAREL'
    when v_text ~ '(travel agency|tour operator|tour packages|holiday packages|travel planner|family vacation|honeymoon packages)' then 'OTHER'
    when v_text ~ '(non.?profit|charity|community organisation|community organization|veterans organisation|veterans organization)' then 'NONPROFIT_COMMUNITY'
    else null
  end;

  if v_code is null then
    -- Use broad business-type hints only when the profile has no stronger signal.
    if v_text ~ '(\mmanufacturer\M)' then v_code := 'ENGINEERING';
    elsif v_text ~ '(\mtrader\M|\mdealer\M|\mwholesaler\M|\mexporter\M)' then v_code := 'B2B_DISTRIBUTION';
    elsif v_text ~ '(\mshop\M|\mretailer\M)' then v_code := 'GENERAL_RETAIL';
    elsif v_text ~ '(\mhome service\M)' then v_code := 'HOME_REPAIR';
    end if;
  end if;

  if v_code is null then return null; end if;

  select id into v_id
  from public.categories
  where category_code = v_code
    and deleted_at is null
    and is_active
    and is_searchable
  order by parent_id nulls last
  limit 1;

  return v_id;
end;
$$;

-- Reconcile primary category for every non-deleted business with a confident match.
-- Existing assignments are retained only when the profile does not support a confident inference.
with classified as (
  select b.id, public.infer_business_category_id(
    b.business_name, b.description, b.business_type, b.keywords
  ) as category_id
  from public.businesses b
  where b.deleted_at is null
),
valid as (
  select id, category_id from classified where category_id is not null
)
update public.business_categories bc
set is_primary = (bc.category_id = v.category_id),
    is_active = (bc.category_id = v.category_id),
    deleted_at = case when bc.category_id = v.category_id then null else coalesce(bc.deleted_at, now()) end,
    is_auto_assigned = true,
    updated_at = now()
from valid v
where bc.business_id = v.id
  and bc.deleted_at is null
  and bc.is_active;

with classified as (
  select b.id, public.infer_business_category_id(
    b.business_name, b.description, b.business_type, b.keywords
  ) as category_id,
  b.created_by, b.updated_by
  from public.businesses b
  where b.deleted_at is null
),
valid as (
  select * from classified where category_id is not null
)
insert into public.business_categories (
  business_id, category_id, is_primary, is_active, is_auto_assigned, created_by, updated_by
)
select v.id, v.category_id, true, true, true, v.created_by, v.updated_by
from valid v
on conflict (business_id, category_id) do update
set is_primary = true,
    is_active = true,
    deleted_at = null,
    is_auto_assigned = true,
    updated_at = now();

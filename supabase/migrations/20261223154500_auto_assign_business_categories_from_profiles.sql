-- Automatically classify existing and newly created businesses from their profile content.
-- Manual category selections are preserved by the trigger and marked is_auto_assigned=false.

alter table public.business_categories
  add column if not exists is_auto_assigned boolean not null default false;

create or replace function public.infer_business_category_id(
  p_business_name text, p_description text, p_business_type text, p_keywords text[] default null
)
returns uuid language plpgsql stable security definer set search_path=public
as $$
declare
  v_text text := lower(concat_ws(' ',p_business_name,p_description,p_business_type,array_to_string(p_keywords,' ')));
  v_code text;
  v_id uuid;
begin
  v_code := case
    when lower(coalesce(p_business_name,'')) = 'tsh media' then 'DIGITAL_MARKETING'
    when lower(coalesce(p_business_name,'')) = 'webji' then 'IT_SOFTWARE'
    when lower(coalesce(p_business_name,'')) = 'yx fulfillment' then 'B2B_DISTRIBUTION'
    when lower(coalesce(p_business_name,'')) = 'ad''s digital business solutions' then 'DIGITAL_MARKETING'
    when v_text ~ '(abdm|hmis|emr|ehr|fhir|health.?tech|healthcare software|medical software|hospital management software)' then 'IT_SOFTWARE'
    when v_text ~ '(fulfillment|fulfilment|third.party logistics|3pl|warehouse management|pick and pack|inventory management)' then 'B2B_DISTRIBUTION'
    when v_text ~ '(digital marketing agency|marketing agency|seo agency|social media marketing agency|advertising agency|performance marketing|media agency)' then 'DIGITAL_MARKETING'
    when v_text ~ '(web hosting|cloud hosting|domain registration|website development|web design|software development|saas|mobile app development|it solutions|cyber security|crm platform|api integration|software platform|technology platform)' then 'IT_SOFTWARE'
    when v_text ~ '(pharma|pharmaceutical|medicine manufacturer|drug manufacturer|api intermediates|bulk drug|oncology intermediates)' then 'PHARMA'
    when v_text ~ '(veterinar|animal health|cattle feed|poultry feed|pet health|animal feed supplement|livestock)' then 'VETERINARY'
    when v_text ~ '(agricultural machinery|farm equipment|tractor parts|rotavator|power weeder|cultivator|harvester|agri equipment|agro machinery)' then 'AGRI_MACHINERY'
    when v_text ~ '(agriculture|organic farming|seeds|fertili[sz]er|pesticide|crop protection|farm input)' then 'AGRICULTURE'
    when v_text ~ '(taxi|cab service|car rental|airport transfer|chauffeur|outstation cab|travel transport)' then 'CAR_RENTAL'
    when v_text ~ '(packers and movers|packing and moving|household shifting|relocation service|warehousing and transit|home nursing|in.?home care|senior care|caregiver|landscape maintenance|lawn care|mowing|edging|weeding|yard cleanup)' then 'HOME_SERVICE'
    when v_text ~ '(alloy wheel|car repair|auto repair|automotive repair|car workshop|bike workshop|vehicle servicing|car servicing)' then 'AUTO_REPAIR'
    when v_text ~ '(automotive parts|auto parts|car accessories|bike accessories|tractor spare)' then 'AUTO_PARTS'
    when v_text ~ '(jeweller|jewellery|jewelry|diamond|gold ornaments|lab-grown diamond)' then 'JEWELLERY'
    when v_text ~ '(gymwear|clothing|apparel|garment|fashion wear|kids wear|baby clothes|boutique|ethnic wear)' then 'APPAREL'
    when v_text ~ '(textile|fabric|silk pillow|home furnishing|garment manufacturing|hosiery|knitwear)' then 'TEXTILES'
    when v_text ~ '(dental|dentist|orthodont)' then 'DENTAL'
    when v_text ~ '(diagnostic lab|pathology|dna test|laboratory testing|medical testing|radiology lab)' then 'DIAGNOSTICS'
    when v_text ~ '(psycholog|psychotherap|counselling|counseling|mental health|trauma therapy|grief therapy)' then 'MENTAL_WELLNESS'
    when v_text ~ '(hospital|clinic|doctor|physician|gynecolog|surgeon|medical care|healthcare provider|medical clinic)' then 'HOSPITALS_CLINICS'
    when v_text ~ '(optical|optometrist|eyewear|vision care)' then 'OPTICAL'
    when v_text ~ '(medical equipment|medical device|surgical instrument|hospital equipment)' then 'MEDICAL_DEVICES'
    when v_text ~ '(beauty salon|salon|spa|beauty clinic|cosmetic treatment|skin care clinic|hair studio)' then 'SALON_BEAUTY'
    when v_text ~ '(digital marketing|seo agency|social media marketing|google ads|meta ads|ppc|advertising|branding agency|marketing services|local seo)' then 'DIGITAL_MARKETING'
    when v_text ~ '(school|college|university|institute|educational institution|academic institution)' then 'SCHOOLS_COLLEGES'
    when v_text ~ '(training institute|professional training|coaching institute|skill development|certification course|vocational training)' then 'TRAINING'
    when v_text ~ '(overseas education|study abroad|immigration consultant|visa consultant|student visa|foreign education)' then 'TRAVEL_EDUCATION'
    when v_text ~ '(restaurant|cafe|food outlet|dine.?in|cloud kitchen|eatery|catering)' then 'RESTAURANTS'
    when v_text ~ '(food manufacturer|food products manufacturer|snack manufacturer|beverage manufacturer|chikki|food processing|dairy products manufacturer)' then 'FOOD_MANUFACTURING'
    when v_text ~ '(grocery|supermarket|provision store|food retail)' then 'GROCERY'
    when v_text ~ '(hotel|resort|guest house|hospitality|homestay)' then 'HOSPITALITY'
    when v_text ~ '(chartered accountant|accounting services|audit firm|gst consultant|tax advisory|financial advisory|investment advisory|insurance agency|wealth management|investor relations|capital markets)' then 'FINANCE_ADVISORY'
    when v_text ~ '(law firm|advocate|legal services|lawyer|compliance consultancy)' then 'LEGAL'
    when v_text ~ '(recruitment agency|staffing|hr consultancy|manpower)' then 'HR_RECRUITMENT'
    when v_text ~ '(market research|business consulting|management consulting|strategy consulting|research consultancy)' then 'RESEARCH_CONSULTING'
    when v_text ~ '(photography|video production|film production|media production|animation studio)' then 'MEDIA_PRODUCTION'
    when v_text ~ '(security service|cctv|surveillance|alarm system|access control)' then 'SECURITY'
    when v_text ~ '(construction company|civil contractor|building contractor|infrastructure contractor)' then 'CONSTRUCTION'
    when v_text ~ '(interior design|home renovation|plumbing|electrical repair|window installation|door installation|home improvement|hvac)' then 'HOME_REPAIR'
    when v_text ~ '(chemical manufacturer|specialty chemicals|industrial chemicals|chemical supplier|engineering plastics|polymer compounds|nylon plastic)' then 'CHEMICALS'
    when v_text ~ '(packaging|printing press|label printing|carton manufacturer)' then 'PACKAGING'
    when v_text ~ '(industrial fastener|engineering works|machine shop|precision machining|metal fabrication|industrial manufacturing|nuts and bolts|moulding dies|sheet metal dies)' then 'ENGINEERING'
    when v_text ~ '(handicraft|handmade gifts|home decor|home décor|gift shop|decorative items)' then 'HANDICRAFTS_GIFTS'
    when v_text ~ '(wholesale|distributor|distribution company|bulk supplier|trading company|exporter|importer)' then 'B2B_DISTRIBUTION'
    when v_text ~ '(retail store|online store|ecommerce store|e-commerce store|shop|retailer)' then 'GENERAL_RETAIL'
    else null end;
  if v_code is null then return null; end if;
  select id into v_id from public.categories where category_code=v_code and deleted_at is null and is_active and is_searchable limit 1;
  return v_id;
end; $$;

create or replace function public.auto_assign_business_category()
returns trigger language plpgsql security definer set search_path=public
as $$
declare v_category_id uuid; v_existing_auto boolean;
begin
  if new.deleted_at is not null then return new; end if;
  select bc.is_auto_assigned into v_existing_auto
  from public.business_categories bc
  where bc.business_id=new.id and bc.is_primary and bc.is_active and bc.deleted_at is null limit 1;

  if coalesce(v_existing_auto,false)=false and exists(
    select 1 from public.business_categories bc where bc.business_id=new.id
      and bc.is_primary and bc.is_active and bc.deleted_at is null
  ) then return new; end if;

  v_category_id := public.infer_business_category_id(new.business_name,new.description,new.business_type,new.keywords);
  if v_category_id is null then return new; end if;

  update public.business_categories set is_primary=false,updated_at=now(),updated_by=new.updated_by
  where business_id=new.id and is_primary and deleted_at is null;

  insert into public.business_categories(business_id,category_id,is_primary,is_active,is_auto_assigned,created_by,updated_by)
  values(new.id,v_category_id,true,true,true,new.created_by,new.updated_by)
  on conflict(business_id,category_id) do update
    set is_primary=true,is_active=true,deleted_at=null,is_auto_assigned=true,updated_at=now(),updated_by=excluded.updated_by;
  return new;
end; $$;

drop trigger if exists trg_auto_assign_business_category on public.businesses;
create trigger trg_auto_assign_business_category
after insert or update of business_name,description,business_type,keywords
on public.businesses for each row execute function public.auto_assign_business_category();

-- Manual owner/admin choices are never overwritten by future profile edits.
create or replace function public.admin_set_business_primary_category(p_business_id uuid,p_category_id uuid)
returns boolean language plpgsql security definer set search_path=public
as $$
declare v_old jsonb; v_new jsonb; v_category_name text;
begin
  if auth.uid() is null or not public.is_super_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  if not exists(select 1 from public.businesses where id=p_business_id and deleted_at is null) then raise exception 'Business not found'; end if;
  if p_category_id is not null then
    select category_name into v_category_name from public.categories where id=p_category_id and is_active and is_searchable and deleted_at is null;
    if not found then raise exception 'Choose an active, searchable category'; end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('category_id',bc.category_id,'is_primary',bc.is_primary)),'[]'::jsonb)
  into v_old from public.business_categories bc where bc.business_id=p_business_id and bc.is_active and bc.deleted_at is null;
  update public.business_categories set is_primary=false,updated_at=now(),updated_by=auth.uid()
  where business_id=p_business_id and is_active and deleted_at is null;
  if p_category_id is not null then
    update public.business_categories set is_primary=true,is_active=true,deleted_at=null,is_auto_assigned=false,updated_at=now(),updated_by=auth.uid()
    where business_id=p_business_id and category_id=p_category_id;
    if not found then
      insert into public.business_categories(business_id,category_id,is_primary,is_active,is_auto_assigned,created_by,updated_by)
      values(p_business_id,p_category_id,true,true,false,auth.uid(),auth.uid());
    end if;
  end if;
  update public.businesses set updated_at=now(),updated_by=auth.uid() where id=p_business_id;
  select coalesce(jsonb_agg(jsonb_build_object('category_id',bc.category_id,'is_primary',bc.is_primary)),'[]'::jsonb)
  into v_new from public.business_categories bc where bc.business_id=p_business_id and bc.is_active and bc.deleted_at is null;
  perform public.admin_write_audit_log('BUSINESSES','UPDATE_PRIMARY_CATEGORY','businesses',p_business_id,v_old,v_new);
  return true;
end; $$;

create or replace function public.set_my_business_primary_category(p_business_id uuid,p_category_id uuid)
returns boolean language plpgsql security definer set search_path=public
as $$
declare v_category_name text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if not exists(select 1 from public.businesses where id=p_business_id and owner_profile_id=auth.uid() and deleted_at is null) then
    raise exception 'Business not found or access denied' using errcode='42501';
  end if;
  if p_category_id is not null then
    select category_name into v_category_name from public.categories where id=p_category_id and is_active and is_searchable and deleted_at is null;
    if not found then raise exception 'Choose an active, searchable category'; end if;
  end if;
  update public.business_categories set is_primary=false,updated_at=now(),updated_by=auth.uid()
  where business_id=p_business_id and is_active and deleted_at is null;
  if p_category_id is not null then
    update public.business_categories set is_primary=true,is_active=true,deleted_at=null,is_auto_assigned=false,updated_at=now(),updated_by=auth.uid()
    where business_id=p_business_id and category_id=p_category_id;
    if not found then
      insert into public.business_categories(business_id,category_id,is_primary,is_active,is_auto_assigned,created_by,updated_by)
      values(p_business_id,p_category_id,true,true,false,auth.uid(),auth.uid());
    end if;
  end if;
  update public.businesses set updated_at=now(),updated_by=auth.uid() where id=p_business_id;
  return true;
end; $$;

-- Backfill all current, non-deleted businesses using the same profile classifier.
with classified as (
  select b.id,public.infer_business_category_id(b.business_name,b.description,b.business_type,b.keywords) category_id
  from public.businesses b where b.deleted_at is null
), valid as (select * from classified where category_id is not null)
update public.business_categories bc
set is_primary=(bc.category_id=v.category_id),is_active=true,deleted_at=null,is_auto_assigned=true,updated_at=now()
from valid v where bc.business_id=v.id and bc.deleted_at is null;

with classified as (
  select b.id,public.infer_business_category_id(b.business_name,b.description,b.business_type,b.keywords) category_id
  from public.businesses b where b.deleted_at is null
), valid as (select * from classified where category_id is not null)
insert into public.business_categories(business_id,category_id,is_primary,is_active,is_auto_assigned,created_by,updated_by)
select v.id,v.category_id,true,true,true,b.created_by,b.updated_by
from valid v join public.businesses b on b.id=v.id
where not exists(select 1 from public.business_categories bc where bc.business_id=v.id and bc.category_id=v.category_id)
on conflict(business_id,category_id) do update
set is_primary=true,is_active=true,deleted_at=null,is_auto_assigned=true,updated_at=now();

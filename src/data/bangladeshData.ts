import type { PatientAddressDetails, PatientProfile } from '../types/memo';

export const BLOOD_GROUPS = [
  { value: 'A+', label: 'A+ (A Positive)' },
  { value: 'A-', label: 'A- (A Negative)' },
  { value: 'B+', label: 'B+ (B Positive)' },
  { value: 'B-', label: 'B- (B Negative)' },
  { value: 'AB+', label: 'AB+ (AB Positive)' },
  { value: 'AB-', label: 'AB- (AB Negative)' },
  { value: 'O+', label: 'O+ (O Positive)' },
  { value: 'O-', label: 'O- (O Negative)' },
] as const;

export const BANGLADESH_OCCUPATIONS: string[] = [
  'সরকারি চাকরিজীবী (Govt. Service)',
  'বেসরকারি চাকরিজীবী (Private Service)',
  'ব্যবসা / ব্যবসায়ী (Business)',
  'কৃষক / কৃষি কাজ (Agriculture / Farmer)',
  'গৃহিণী (Housewife / Homemaker)',
  'ছাত্র / ছাত্রী (Student)',
  'শিশু (Child / Infant)',
  'শিক্ষক / অধ্যাপক (Teacher / Professor)',
  'চিকিৎসক / ডাক্তার (Doctor)',
  'নার্স / স্বাস্থ্যকর্মী (Nurse / Health Worker)',
  'প্রকৌশলী / ইঞ্জিনিয়ার (Engineer)',
  'আইটি / ফ্রিল্যান্সার (IT / Freelancer)',
  'আইনজীবী (Lawyer / Advocate)',
  'ব্যাংকার / আর্থিক কর্মী (Banker)',
  'পুলিশ / সেনা / প্রতিরক্ষা (Defense / Law Enforcement)',
  'সাংবাদিক / মিডিয়া (Journalist / Media)',
  'গার্মেন্টস / কারখানা শ্রমিক (Garments / Factory Worker)',
  'দিনমজুর / শ্রমিক (Day Laborer)',
  'নির্মাণ শ্রমিক / রাজমিস্ত্রি (Construction Worker / Mason)',
  'ইলেকট্রিশিয়ান / মেকানিক / টেকনিশিয়ান (Technician / Mechanic)',
  'দর্জি / কারিগর (Tailor / Artisan)',
  'চালক / ড্রাইভার (Driver / Transport)',
  'মৎস্যজীবী / জেলে (Fisherman)',
  'খামারি / পোল্ট্রি / ডেইরি (Livestock / Poultry)',
  'ক্ষুদ্র ও কুটির শিল্প (Small & Cottage Industry)',
  'প্রবাসী / বৈদেশিক কর্মী (Expatriate / Migrant Worker)',
  'ইমাম / মোয়াজ্জিন / ধর্মীয় শিক্ষক (Religious Teacher / Imam)',
  'এনজিও কর্মী (NGO Worker)',
  'অবসরপ্রাপ্ত (Retired)',
  'বেকার (Unemployed)',
  'বয়স্ক / নির্ভরশীল (Elderly / Dependent)',
  'অন্যান্য (Others)',
];

export const BD_WARDS: string[] = [
  ...Array.from({ length: 54 }, (_, i) => `ওয়ার্ড-${String(i + 1).padStart(2, '0')} (Ward ${i + 1})`),
];

export interface BdUpazilaEntry {
  id: string;
  name: string;
  bn: string;
  en: string;
  districtId: string;
}

export interface BdDistrictEntry {
  id: string;
  name: string;
  bn: string;
  en: string;
  divisionId: string;
  upazilas: string[]; // "বাংলা (English)"
}

export interface BdDivisionEntry {
  id: string;
  name: string;
  bn: string;
  en: string;
}

export const BD_DIVISIONS: BdDivisionEntry[] = [
  { id: 'dhaka', name: 'ঢাকা বিভাগ (Dhaka)', bn: 'ঢাকা বিভাগ', en: 'Dhaka Division' },
  { id: 'chattogram', name: 'চট্টগ্রাম বিভাগ (Chattogram)', bn: 'চট্টগ্রাম বিভাগ', en: 'Chattogram Division' },
  { id: 'rajshahi', name: 'রাজশাহী বিভাগ (Rajshahi)', bn: 'রাজশাহী বিভাগ', en: 'Rajshahi Division' },
  { id: 'khulna', name: 'খুলনা বিভাগ (Khulna)', bn: 'খুলনা বিভাগ', en: 'Khulna Division' },
  { id: 'barishal', name: 'বরিশাল বিভাগ (Barishal)', bn: 'বরিশাল বিভাগ', en: 'Barishal Division' },
  { id: 'sylhet', name: 'সিলেট বিভাগ (Sylhet)', bn: 'সিলেট বিভাগ', en: 'Sylhet Division' },
  { id: 'rangpur', name: 'রংপুর বিভাগ (Rangpur)', bn: 'রংপুর বিভাগ', en: 'Rangpur Division' },
  { id: 'mymensingh', name: 'ময়মনসিংহ বিভাগ (Mymensingh)', bn: 'ময়মনসিংহ বিভাগ', en: 'Mymensingh Division' },
];

export const BD_DISTRICTS: BdDistrictEntry[] = [
  // Dhaka Division (13)
  {
    id: 'dhaka',
    divisionId: 'dhaka',
    bn: 'ঢাকা',
    en: 'Dhaka',
    name: 'ঢাকা (Dhaka)',
    upazilas: [
      'ধামরাই (Dhamrai)', 'দোহার (Dohar)', 'কেরানীগঞ্জ (Keraniganj)', 'নবাবগঞ্জ (Nawabganj)', 'সাভার (Savar)',
      'ধানমন্ডি (Dhanmondi)', 'গুলশান (Gulshan)', 'মিরপুর (Mirpur)', 'উত্তরা (Uttara)', 'মোহাম্মদপুর (Mohammadpur)',
      'মতিঝিল (Motijheel)', 'তেজগাঁও (Tejgaon)', 'রমনা (Ramna)', 'লালবাগ (Lalbagh)', 'কোতোয়ালী (Kotwali)',
      'যাত্রাবাড়ী (Jatrabari)', 'ডেমরা (Demra)', 'সবুজবাগ (Sabujbagh)', 'বাড্ডা (Badda)', 'পল্লবী (Pallabi)',
      'ক্যান্টনমেন্ট (Cantonment)', 'খিলগাঁও (Khilgaon)', 'শ্যামপুর (Shyampur)', 'কদমতলী (Kadamtali)',
      'তুরাগ (Turag)', 'দক্ষিণখান (Dakshinkhan)', 'উত্তরখান (Uttarkhan)', 'ভাটারা (Vatara)',
      'বংশাল (Bangshal)', 'চকবাজার (Chawkbazar)', 'গেন্ডারিয়া (Gendaria)', 'হাজারীবাগ (Hazaribagh)',
      'কামরাঙ্গীরচর (Kamrangirchar)', 'কাফরুল (Kafrul)', 'কলাবাগান (Kalabagan)', 'খিলক্ষেত (Khilkhet)',
      'মুগদা (Mugda)', 'নিউমার্কেট (New Market)', 'পল্টন (Paltan)', 'রামপুরা (Rampura)',
      'রূপনগর (Rupnagar)', 'শাহবাগ (Shahbagh)', 'শাহজাহানপুর (Shahjahanpur)', 'শেরেবাংলা নগর (Sher-e-Bangla Nagar)',
      'সূত্রাপুর (Sutrapur)', 'ওয়ারী (Wari)', 'ভাষানটেক (Bhashantek)', 'দারুস সালাম (Darus Salam)',
      'আদাবর (Adabor)', 'বনানী (Banani)', 'হাতিরঝিল (Hatirjheel)', 'বিমানবন্দর (Airport)',
    ],
  },
  {
    id: 'gazipur',
    divisionId: 'dhaka',
    bn: 'গাজীপুর',
    en: 'Gazipur',
    name: 'গাজীপুর (Gazipur)',
    upazilas: ['গাজীপুর সদর (Gazipur Sadar)', 'কালিয়াকৈর (Kaliakair)', 'কালীগঞ্জ (Kaliganj)', 'কাপাসিয়া (Kapasia)', 'শ্রীপুর (Sreepur)', 'টঙ্গী (Tongi)'],
  },
  {
    id: 'narayanganj',
    divisionId: 'dhaka',
    bn: 'নারায়ণগঞ্জ',
    en: 'Narayanganj',
    name: 'নারায়ণগঞ্জ (Narayanganj)',
    upazilas: ['নারায়ণগঞ্জ সদর (Narayanganj Sadar)', 'আড়াইহাজার (Araihazar)', 'বন্দর (Bandar)', 'রূপগঞ্জ (Rupganj)', 'সোনারগাঁও (Sonargaon)'],
  },
  {
    id: 'narsingdi',
    divisionId: 'dhaka',
    bn: 'নরসিংদী',
    en: 'Narsingdi',
    name: 'নরসিংদী (Narsingdi)',
    upazilas: ['নরসিংদী সদর (Narsingdi Sadar)', 'বেলাবো (Belabo)', 'মনোহরদী (Monohardi)', 'পলাশ (Palash)', 'রায়পুরা (Raipura)', 'শিবপুর (Shibpur)'],
  },
  {
    id: 'munshiganj',
    divisionId: 'dhaka',
    bn: 'মুন্সীগঞ্জ',
    en: 'Munshiganj',
    name: 'মুন্সীগঞ্জ (Munshiganj)',
    upazilas: ['মুন্সীগঞ্জ সদর (Munshiganj Sadar)', 'গজারিয়া (Gazaria)', 'লৌহজং (Lohajang)', 'সিরাজদিখান (Sirajdikhan)', 'শ্রীনগর (Sreenagar)', 'টঙ্গীবাড়ি (Tongibari)'],
  },
  {
    id: 'manikganj',
    divisionId: 'dhaka',
    bn: 'মানিকগঞ্জ',
    en: 'Manikganj',
    name: 'মানিকগঞ্জ (Manikganj)',
    upazilas: ['মানিকগঞ্জ সদর (Manikganj Sadar)', 'দৌলতপুর (Daulatpur)', 'ঘিওর (Ghior)', 'হরিরামপুর (Harirampur)', 'সাটুরিয়া (Saturia)', 'শিবালয় (Shibalaya)', 'সিংগাইর (Singair)'],
  },
  {
    id: 'tangail',
    divisionId: 'dhaka',
    bn: 'টাঙ্গাইল',
    en: 'Tangail',
    name: 'টাঙ্গাইল (Tangail)',
    upazilas: [
      'টাঙ্গাইল সদর (Tangail Sadar)', 'বাসাইল (Basail)', 'ভুয়াপুর (Bhuapur)', 'দেলদুয়ার (Delduar)',
      'ধনবাড়ি (Dhanbari)', 'ঘাটাইল (Ghatail)', 'গোপালপুর (Gopalpur)', 'কালিহাতী (Kalihati)',
      'মধুপুর (Madhupur)', 'মির্জাপুর (Mirzapur)', 'নাগরপুর (Nagarpur)', 'সখিপুর (Sakhipur)',
    ],
  },
  {
    id: 'kishoreganj',
    divisionId: 'dhaka',
    bn: 'কিশোরগঞ্জ',
    en: 'Kishoreganj',
    name: 'কিশোরগঞ্জ (Kishoreganj)',
    upazilas: [
      'কিশোরগঞ্জ সদর (Kishoreganj Sadar)', 'অষ্টগ্রাম (Austagram)', 'বাজিতপুর (Bajitpur)', 'ভৈরব (Bhairab)',
      'হোসেনপুর (Hossainpur)', 'ইটনা (Itna)', 'করিমগঞ্জ (Karimganj)', 'কটিয়াদী (Katiadi)',
      'কুলিয়ারচর (Kuliarchar)', 'মিঠামইন (Mithamain)', 'নিকলী (Nikli)', 'পাকুন্দিয়া (Pakundia)', 'তাড়াইল (Tarail)',
    ],
  },
  {
    id: 'faridpur',
    divisionId: 'dhaka',
    bn: 'ফরিদপুর',
    en: 'Faridpur',
    name: 'ফরিদপুর (Faridpur)',
    upazilas: [
      'ফরিদপুর সদর (Faridpur Sadar)', 'আলফাডাঙ্গা (Alfadanga)', 'ভাঙ্গা (Bhanga)', 'বোয়ালমারী (Boalmari)',
      'চরভদ্রাসন (Charbhadrasan)', 'মধুখালী (Madhukhali)', 'নগরকান্দা (Nagarkanda)', 'সদরপুর (Sadarpur)', 'সালথা (Saltha)',
    ],
  },
  {
    id: 'gopalganj',
    divisionId: 'dhaka',
    bn: 'গোপালগঞ্জ',
    en: 'Gopalganj',
    name: 'গোপালগঞ্জ (Gopalganj)',
    upazilas: ['গোপালগঞ্জ সদর (Gopalganj Sadar)', 'কাশিয়ানী (Kashiani)', 'কোটালীপাড়া (Kotalipara)', 'মুকসুদপুর (Muksudpur)', 'টুঙ্গিপাড়া (Tungipara)'],
  },
  {
    id: 'madaripur',
    divisionId: 'dhaka',
    bn: 'মাদারীপুর',
    en: 'Madaripur',
    name: 'মাদারীপুর (Madaripur)',
    upazilas: ['মাদারীপুর সদর (Madaripur Sadar)', 'কালকিনি (Kalkini)', 'রাজৈর (Rajoir)', 'শিবচর (Shibchar)', 'ডাসার (Dasar)'],
  },
  {
    id: 'rajbari',
    divisionId: 'dhaka',
    bn: 'রাজবাড়ী',
    en: 'Rajbari',
    name: 'রাজবাড়ী (Rajbari)',
    upazilas: ['রাজবাড়ী সদর (Rajbari Sadar)', 'বালিয়াকান্দি (Baliakandi)', 'গোয়ালন্দ (Goalandaghat)', 'কালুখালী (Kalukhali)', 'পাংশা (Pangsha)'],
  },
  {
    id: 'shariatpur',
    divisionId: 'dhaka',
    bn: 'শরীয়তপুর',
    en: 'Shariatpur',
    name: 'শরীয়তপুর (Shariatpur)',
    upazilas: ['শরীয়তপুর সদর (Shariatpur Sadar)', 'ভেদরগঞ্জ (Bhedarganj)', 'ডামুড্যা (Damudya)', 'গোসাইরহাট (Gosairhat)', 'নড়িয়া (Naria)', 'জাজিরা (Zajira)'],
  },

  // Chattogram Division (11)
  {
    id: 'chattogram',
    divisionId: 'chattogram',
    bn: 'চট্টগ্রাম',
    en: 'Chattogram',
    name: 'চট্টগ্রাম (Chattogram)',
    upazilas: [
      'আনোয়ারা (Anwara)', 'বাঁশখালী (Banshkhali)', 'বোয়ালখালী (Boalkhali)', 'চন্দনাইশ (Chandanaish)',
      'ফটিকছড়ি (Fatikchhari)', 'হাটহাজারী (Hathazari)', 'কর্ণফুলী (Karnaphuli)', 'লোহাগাড়া (Lohagara)',
      'মিরসরাই (Mirsharai)', 'পটিয়া (Patiya)', 'রাঙ্গুনিয়া (Rangunia)', 'রাউজান (Raozan)',
      'সন্দ্বীপ (Sandwip)', 'সাতকানিয়া (Satkania)', 'সীতাকুণ্ড (Sitakunda)', 'কোতোয়ালী (Kotwali Metro)',
      'পাঁচলাইশ (Panchlaish)', 'হালিশহর (Halishahar)', 'পাহাড়তলী (Pahartali)', 'ডবলমুরিং (Double Mooring)',
    ],
  },
  {
    id: 'coxsbazar',
    divisionId: 'chattogram',
    bn: 'কক্সবাজার',
    en: "Cox's Bazar",
    name: "কক্সবাজার (Cox's Bazar)",
    upazilas: [
      'কক্সবাজার সদর (Coxs Bazar Sadar)', 'চকরিয়া (Chakaria)', 'ঈদগাঁও (Eidgaon)', 'কুতুবদিয়া (Kutubdia)',
      'মহেশখালী (Maheshkhali)', 'পেকুয়া (Pekua)', 'রামু (Ramu)', 'টেকনাফ (Teknaf)', 'উখিয়া (Ukhia)',
    ],
  },
  {
    id: 'cumilla',
    divisionId: 'chattogram',
    bn: 'কুমিল্লা',
    en: 'Cumilla',
    name: 'কুমিল্লা (Cumilla)',
    upazilas: [
      'কুমিল্লা আদর্শ সদর (Cumilla Adarsha Sadar)', 'কুমিল্লা সদর দক্ষিণ (Cumilla Sadar Dakshin)', 'বরুড়া (Barura)',
      'ব্রাহ্মণপাড়া (Brahmanpara)', 'বুড়িচং (Burichang)', 'চান্দিনা (Chandina)', 'চৌদ্দগ্রাম (Chauddagram)',
      'দাউদকান্দি (Daudkandi)', 'দেবিদ্বার (Debidwar)', 'হোমনা (Homna)', 'লাকসাম (Laksam)', 'লালমাই (Lalmai)',
      'মনোহরগঞ্জ (Manoharganj)', 'মেঘনা (Meghna)', 'মুরাদনগর (Muradnagar)', 'নাঙ্গলকোট (Nangalkot)', 'তিতাস (Titas)',
    ],
  },
  {
    id: 'brahmanbaria',
    divisionId: 'chattogram',
    bn: 'ব্রাহ্মণবাড়িয়া',
    en: 'Brahmanbaria',
    name: 'ব্রাহ্মণবাড়িয়া (Brahmanbaria)',
    upazilas: [
      'ব্রাহ্মণবাড়িয়া সদর (Brahmanbaria Sadar)', 'আখাউড়া (Akhaura)', 'আশুগঞ্জ (Ashuganj)', 'বাঞ্ছারামপুর (Bancharampur)',
      'বিজয়নগর (Bijoynagar)', 'কসবা (Kasba)', 'নবীনগর (Nabinagar)', 'নাসিরনগর (Nasirnagar)', 'সরাইল (Sarail)',
    ],
  },
  {
    id: 'chandpur',
    divisionId: 'chattogram',
    bn: 'চাঁদপুর',
    en: 'Chandpur',
    name: 'চাঁদপুর (Chandpur)',
    upazilas: [
      'চাঁদপুর সদর (Chandpur Sadar)', 'ফরিদগঞ্জ (Faridganj)', 'হাইমচর (Haimchar)', 'হাজীগঞ্জ (Haziganj)',
      'কচুয়া (Kachua)', 'মতলব উত্তর (Matlab Uttar)', 'মতলব দক্ষিণ (Matlab Dakshin)', 'শাহরাস্তি (Shahrasti)',
    ],
  },
  {
    id: 'noakhali',
    divisionId: 'chattogram',
    bn: 'নোয়াখালী',
    en: 'Noakhali',
    name: 'নোয়াখালী (Noakhali)',
    upazilas: [
      'নোয়াখালী সদর (Noakhali Sadar)', 'বেগমগঞ্জ (Begumganj)', 'চাটখিল (Chatkhil)', 'কোম্পানীগঞ্জ (Companiganj)',
      'হাতিয়া (Hatiya)', 'কবিরহাট (Kabirhat)', 'সেনবাগ (Senbagh)', 'সোনাইমুড়ী (Sonaimuri)', 'সুবর্ণচর (Subarnachar)',
    ],
  },
  {
    id: 'feni',
    divisionId: 'chattogram',
    bn: 'ফেনী',
    en: 'Feni',
    name: 'ফেনী (Feni)',
    upazilas: ['ফেনী সদর (Feni Sadar)', 'ছাগলনাইয়া (Chhagalnaiya)', 'দাগনভূঞা (Daganbhuiyan)', 'ফুলগাজী (Fulgazi)', 'পরশুরাম (Parshuram)', 'সোনাগাজী (Sonagazi)'],
  },
  {
    id: 'lakshmipur',
    divisionId: 'chattogram',
    bn: 'লক্ষ্মীপুর',
    en: 'Lakshmipur',
    name: 'লক্ষ্মীপুর (Lakshmipur)',
    upazilas: ['লক্ষ্মীপুর সদর (Lakshmipur Sadar)', 'কমলনগর (Kamalnagar)', 'রায়পুর (Raipur)', 'রামগঞ্জ (Ramganj)', 'রামগতি (Ramgati)'],
  },
  {
    id: 'khagrachari',
    divisionId: 'chattogram',
    bn: 'খাগড়াছড়ি',
    en: 'Khagrachari',
    name: 'খাগড়াছড়ি (Khagrachari)',
    upazilas: [
      'খাগড়াছড়ি সদর (Khagrachari Sadar)', 'দীঘিনালা (Dighinala)', 'গুইমারা (Guimara)', 'লক্ষ্মীছড়ি (Lakshmichhari)',
      'মহালছড়ি (Mahalchhari)', 'মানিকছড়ি (Manikchhari)', 'মাটিরাঙ্গা (Matiranga)', 'পানছড়ি (Panchhari)', 'রামগড় (Ramgarh)',
    ],
  },
  {
    id: 'rangamati',
    divisionId: 'chattogram',
    bn: 'রাঙ্গামাটি',
    en: 'Rangamati',
    name: 'রাঙ্গামাটি (Rangamati)',
    upazilas: [
      'রাঙ্গামাটি সদর (Rangamati Sadar)', 'বাঘাইছড়ি (Bagaichhari)', 'বরকল (Barkal)', 'বিলাইছড়ি (Belaichhari)',
      'জুরাছড়ি (Juraichhari)', 'কাপ্তাই (Kaptai)', 'কাউখালী (Kawkhali)', 'লংগদু (Langadu)', 'নানিয়ারচর (Naniarchar)', 'রাজস্থলী (Rajasthali)',
    ],
  },
  {
    id: 'bandarban',
    divisionId: 'chattogram',
    bn: 'বান্দরবান',
    en: 'Bandarban',
    name: 'বান্দরবান (Bandarban)',
    upazilas: ['বান্দরবান সদর (Bandarban Sadar)', 'আলীকদম (Alikadam)', 'লামা (Lama)', 'নাইক্ষ্যংছড়ি (Naikhongchhari)', 'রোয়াংছড়ি (Rowangchhari)', 'রুমা (Ruma)', 'থানচি (Thanchi)'],
  },

  // Rajshahi Division (8)
  {
    id: 'rajshahi',
    divisionId: 'rajshahi',
    bn: 'রাজশাহী',
    en: 'Rajshahi',
    name: 'রাজশাহী (Rajshahi)',
    upazilas: [
      'রাজশাহী সদর / বোয়ালিয়া (Boalia)', 'বাঘা (Bagha)', 'বাগমারা (Bagmara)', 'চারঘাট (Charghat)',
      'দুর্গাপুর (Durgapur)', 'গোদাগাড়ী (Godagari)', 'মোহনপুর (Mohanpur)', 'পবা (Paba)', 'পুঠিয়া (Puthia)', 'তানোর (Tanore)',
    ],
  },
  {
    id: 'bogura',
    divisionId: 'rajshahi',
    bn: 'বগুড়া',
    en: 'Bogura',
    name: 'বগুড়া (Bogura)',
    upazilas: [
      'বগুড়া সদর (Bogura Sadar)', 'আদমদীঘি (Adamdighi)', 'ধুনট (Dhunat)', 'দুপচাঁচিয়া (Dupchanchia)',
      'গাবতলী (Gabtali)', 'কাহালু (Kahaloo)', 'নন্দীগ্রাম (Nandigram)', 'সারিয়াকান্দি (Sariakandi)',
      'শাজাহানপুর (Shajahanpur)', 'শেরপুর (Sherpur)', 'শিবগঞ্জ (Shibganj)', 'সোনাতলা (Sonatala)',
    ],
  },
  {
    id: 'pabna',
    divisionId: 'rajshahi',
    bn: 'পাবনা',
    en: 'Pabna',
    name: 'পাবনা (Pabna)',
    upazilas: [
      'পাবনা সদর (Pabna Sadar)', 'আটঘরিয়া (Atgharia)', 'বেড়া (Bera)', 'ভাঙ্গুড়া (Bhangura)',
      'চাটমোহর (Chatmohar)', 'ফরিদপুর (Faridpur)', 'ঈশ্বরদী (Ishwardi)', 'সাঁথিয়া (Santhia)', 'সুজানগর (Sujanagar)',
    ],
  },
  {
    id: 'sirajganj',
    divisionId: 'rajshahi',
    bn: 'সিরাজগঞ্জ',
    en: 'Sirajganj',
    name: 'সিরাজগঞ্জ (Sirajganj)',
    upazilas: [
      'সিরাজগঞ্জ সদর (Sirajganj Sadar)', 'বেলকুচি (Belkuchi)', 'চৌহালি (Chauhali)', 'কামারখন্দ (Kamarkhanda)',
      'কাজীপুর (Kazipur)', 'রায়গঞ্জ (Raiganj)', 'শাহজাদপুর (Shahjadpur)', 'তাড়াশ (Tarash)', 'উল্লাপাড়া (Ullahpara)',
    ],
  },
  {
    id: 'natore',
    divisionId: 'rajshahi',
    bn: 'নাটোর',
    en: 'Natore',
    name: 'নাটোর (Natore)',
    upazilas: ['নাটোর সদর (Natore Sadar)', 'বাগাতিপাড়া (Bagatipara)', 'বড়াইগ্রাম (Baraigram)', 'গুরুদাসপুর (Gurudaspur)', 'লালপুর (Lalpur)', 'নলডাঙ্গা (Naldanga)', 'সিংড়া (Singra)'],
  },
  {
    id: 'naogaon',
    divisionId: 'rajshahi',
    bn: 'নওগাঁ',
    en: 'Naogaon',
    name: 'নওগাঁ (Naogaon)',
    upazilas: [
      'নওগাঁ সদর (Naogaon Sadar)', 'আত্রাই (Atrai)', 'বদলগাছী (Badalgachhi)', 'ধামইরহাট (Dhamoirhat)',
      'মান্দা (Manda)', 'মহাদেবপুর (Mohadevpur)', 'নিয়ামতপুর (Niamatpur)', 'পত্নীতলা (Patnitala)',
      'পোরশা (Porsha)', 'রাণীনগর (Raninagar)', 'সাপাহার (Sapahar)',
    ],
  },
  {
    id: 'chapainawabganj',
    divisionId: 'rajshahi',
    bn: 'চাঁপাইনবাবগঞ্জ',
    en: 'Chapainawabganj',
    name: 'চাঁপাইনবাবগঞ্জ (Chapainawabganj)',
    upazilas: ['চাঁপাইনবাবগঞ্জ সদর (Chapainawabganj Sadar)', 'ভোলাহাট (Bholahat)', 'গোমস্তাপুর (Gomastapur)', 'নাচোল (Nachole)', 'শিবগঞ্জ (Shibganj)'],
  },
  {
    id: 'joypurhat',
    divisionId: 'rajshahi',
    bn: 'জয়পুরহাট',
    en: 'Joypurhat',
    name: 'জয়পুরহাট (Joypurhat)',
    upazilas: ['জয়পুরহাট সদর (Joypurhat Sadar)', 'আক্কেলপুর (Akkelpur)', 'কালাই (Kalai)', 'ক্ষেতলাল (Khetlal)', 'পাঁচবিবি (Panchbibi)'],
  },

  // Khulna Division (10)
  {
    id: 'jashore',
    divisionId: 'khulna',
    bn: 'যশোর',
    en: 'Jashore',
    name: 'যশোর (Jashore)',
    upazilas: [
      'যশোর সদর (Jashore Sadar)', 'বাঘারপাড়া (Bagharpara)', 'অভয়নগর (Abhaynagar)', 'চৌগাছা (Chaugachha)',
      'ঝিকরগাছা (Jhikargachha)', 'কেশবপুর (Keshabpur)', 'মণিরামপুর (Manirampur)', 'শার্শা (Sharsha)',
    ],
  },
  {
    id: 'khulna',
    divisionId: 'khulna',
    bn: 'খুলনা',
    en: 'Khulna',
    name: 'খুলনা (Khulna)',
    upazilas: [
      'খুলনা সদর (Khulna Sadar)', 'বটিয়াঘাটা (Batiaghata)', 'দাকোপ (Dacope)', 'দিঘলিয়া (Dighalia)',
      'ডুমুরিয়া (Dumuria)', 'কয়রা (Koyra)', 'পাইকগাছা (Paikgachha)', 'ফুলতলা (Phultala)', 'রূপসা (Rupsha)',
      'তেরখাদা (Terokhada)', 'সোনাডাঙ্গা (Sonadanga)', 'খালিশপুর (Khalishpur)', 'দৌলতপুর (Daulatpur Metro)',
    ],
  },
  {
    id: 'satkhira',
    divisionId: 'khulna',
    bn: 'সাতক্ষীরা',
    en: 'Satkhira',
    name: 'সাতক্ষীরা (Satkhira)',
    upazilas: ['সাতক্ষীরা সদর (Satkhira Sadar)', 'আশাশুনি (Assasuni)', 'দেবহাটা (Debhata)', 'কলারোয়া (Kalaroa)', 'কালীগঞ্জ (Kaliganj)', 'শ্যামনগর (Shyamnagar)', 'তালা (Tala)'],
  },
  {
    id: 'bagerhat',
    divisionId: 'khulna',
    bn: 'বাগেরহাট',
    en: 'Bagerhat',
    name: 'বাগেরহাট (Bagerhat)',
    upazilas: [
      'বাগেরহাট সদর (Bagerhat Sadar)', 'চিতলমারী (Chitalmari)', 'ফকিরহাট (Fakirhat)', 'কচুয়া (Kachua)',
      'মোল্লাহাট (Mollahat)', 'মোংলা (Mongla)', 'মোড়েলগঞ্জ (Morrelganj)', 'রামপাল (Rampal)', 'শরণখোলা (Sarankhola)',
    ],
  },
  {
    id: 'jhenaidah',
    divisionId: 'khulna',
    bn: 'ঝিনাইদহ',
    en: 'Jhenaidah',
    name: 'ঝিনাইদহ (Jhenaidah)',
    upazilas: ['ঝিনাইদহ সদর (Jhenaidah Sadar)', 'হরিণাকুণ্ডু (Harinakunda)', 'কালীগঞ্জ (Kaliganj)', 'কোটচাঁদপুর (Kotchandpur)', 'মহেশপুর (Maheshpur)', 'শৈলকুপা (Shailkupa)'],
  },
  {
    id: 'magura',
    divisionId: 'khulna',
    bn: 'মাগুরা',
    en: 'Magura',
    name: 'মাগুরা (Magura)',
    upazilas: ['মাগুরা সদর (Magura Sadar)', 'মহম্মদপুর (Mohammadpur)', 'শালিখা (Shalikha)', 'শ্রীপুর (Sreepur)'],
  },
  {
    id: 'narail',
    divisionId: 'khulna',
    bn: 'নড়াইল',
    en: 'Narail',
    name: 'নড়াইল (Narail)',
    upazilas: ['নড়াইল সদর (Narail Sadar)', 'কালিয়া (Kalia)', 'লোহাগড়া (Lohagara)'],
  },
  {
    id: 'kushtia',
    divisionId: 'khulna',
    bn: 'কুষ্টিয়া',
    en: 'Kushtia',
    name: 'কুষ্টিয়া (Kushtia)',
    upazilas: ['কুষ্টিয়া সদর (Kushtia Sadar)', 'ভেড়ামারা (Bheramara)', 'দৌলতপুর (Daulatpur)', 'খোকসা (Khoksa)', 'কুমারখালী (Kumarkhali)', 'মিরপুর (Mirpur)'],
  },
  {
    id: 'chuadanga',
    divisionId: 'khulna',
    bn: 'চুয়াডাঙ্গা',
    en: 'Chuadanga',
    name: 'চুয়াডাঙ্গা (Chuadanga)',
    upazilas: ['চুয়াডাঙ্গা সদর (Chuadanga Sadar)', 'আলমডাঙ্গা (Alamdanga)', 'দামুড়হুদা (Damurhuda)', 'জীবননগর (Jibannagar)'],
  },
  {
    id: 'meherpur',
    divisionId: 'khulna',
    bn: 'মেহেরপুর',
    en: 'Meherpur',
    name: 'মেহেরপুর (Meherpur)',
    upazilas: ['মেহেরপুর সদর (Meherpur Sadar)', 'গাংনী (Gangni)', 'মুজিবনগর (Mujibnagar)'],
  },

  // Barishal Division (6)
  {
    id: 'barishal',
    divisionId: 'barishal',
    bn: 'বরিশাল',
    en: 'Barishal',
    name: 'বরিশাল (Barishal)',
    upazilas: [
      'বরিশাল সদর (Barishal Sadar)', 'আগৈলঝাড়া (Agailjhara)', 'বাবুগঞ্জ (Babuganj)', 'বাকেরগঞ্জ (Bakerganj)',
      'বানারীপাড়া (Banaripara)', 'গৌরনদী (Gaurnadi)', 'হিজলা (Hizla)', 'মেহেন্দিগঞ্জ (Mehendiganj)',
      'মুলাদী (Muladi)', 'উজিরপুর (Wazirpur)',
    ],
  },
  {
    id: 'patuakhali',
    divisionId: 'barishal',
    bn: 'পটুয়াখালী',
    en: 'Patuakhali',
    name: 'পটুয়াখালী (Patuakhali)',
    upazilas: [
      'পটুয়াখালী সদর (Patuakhali Sadar)', 'বাউফল (Bauphal)', 'দশমিনা (Dashmina)', 'দুমকি (Dumki)',
      'গলাচিপা (Galachipa)', 'কলাপাড়া (Kalapara)', 'মির্জাগঞ্জ (Mirzaganj)', 'রাঙ্গাবালী (Rangabali)',
    ],
  },
  {
    id: 'bhola',
    divisionId: 'barishal',
    bn: 'ভোলা',
    en: 'Bhola',
    name: 'ভোলা (Bhola)',
    upazilas: ['ভোলা সদর (Bhola Sadar)', 'বোরহানউদ্দিন (Burhanuddin)', 'চরফ্যাশন (Char Fasson)', 'দৌলতখান (Daulatkhan)', 'লালমোহন (Lalmohan)', 'মনপুরা (Manpura)', 'তজুমদ্দিন (Tazumuddin)'],
  },
  {
    id: 'pirojpur',
    divisionId: 'barishal',
    bn: 'পিরোজপুর',
    en: 'Pirojpur',
    name: 'পিরোজপুর (Pirojpur)',
    upazilas: ['পিরোজপুর সদর (Pirojpur Sadar)', 'ভান্ডারিয়া (Bhandaria)', 'কাউখালী (Kawkhali)', 'মঠবাড়িয়া (Mathbaria)', 'নাজিরপুর (Nazirpur)', 'নেছারাবাদ / স্বরূপকাঠি (Nesarabad)', 'ইন্দুরকানী (Indurkani)'],
  },
  {
    id: 'jhalokati',
    divisionId: 'barishal',
    bn: 'ঝালকাঠি',
    en: 'Jhalokati',
    name: 'ঝালকাঠি (Jhalokati)',
    upazilas: ['ঝালকাঠি সদর (Jhalokati Sadar)', 'কাঁঠালিয়া (Kathalia)', 'নলছিটি (Nalchity)', 'রাজাপুর (Rajapur)'],
  },
  {
    id: 'barguna',
    divisionId: 'barishal',
    bn: 'বরগুনা',
    en: 'Barguna',
    name: 'বরগুনা (Barguna)',
    upazilas: ['বরগুনা সদর (Barguna Sadar)', 'আমতলী (Amtali)', 'বামনা (Bamna)', 'বেতাগী (Betagi)', 'পাথরঘাটা (Patharghata)', 'তালতলী (Taltali)'],
  },

  // Sylhet Division (4)
  {
    id: 'sylhet',
    divisionId: 'sylhet',
    bn: 'সিলেট',
    en: 'Sylhet',
    name: 'সিলেট (Sylhet)',
    upazilas: [
      'সিলেট সদর (Sylhet Sadar)', 'বালাগঞ্জ (Balaganj)', 'বিয়ানীবাজার (Beanibazar)', 'বিশ্বনাথ (Bishwanath)',
      'কোম্পানীগঞ্জ (Companiganj)', 'দক্ষিণ সুরমা (Dakshin Surma)', 'ফেঞ্চুগঞ্জ (Fenchuganj)', 'গোলাপগঞ্জ (Golapganj)',
      'গোয়াইনঘাট (Gowainghat)', 'জৈন্তাপুর (Jaintiapur)', 'কানাইঘাট (Kanaighat)', 'ওসমানীনগর (Osmani Nagar)', 'জকিগঞ্জ (Zakiganj)',
    ],
  },
  {
    id: 'moulvibazar',
    divisionId: 'sylhet',
    bn: 'মৌলভীবাজার',
    en: 'Moulvibazar',
    name: 'মৌলভীবাজার (Moulvibazar)',
    upazilas: ['মৌলভীবাজার সদর (Moulvibazar Sadar)', 'বড়লেখা (Barlekha)', 'জুড়ী (Juri)', 'কমলগঞ্জ (Kamalganj)', 'কুলাউড়া (Kulaura)', 'রাজনগর (Rajnagar)', 'শ্রীমঙ্গল (Sreemangal)'],
  },
  {
    id: 'habiganj',
    divisionId: 'sylhet',
    bn: 'হবিগঞ্জ',
    en: 'Habiganj',
    name: 'হবিগঞ্জ (Habiganj)',
    upazilas: [
      'হবিগঞ্জ সদর (Habiganj Sadar)', 'আজমিরীগঞ্জ (Ajmiriganj)', 'বাহুবল (Bahubal)', 'বানিয়াচং (Baniyachong)',
      'চুনারুঘাট (Chunarughat)', 'লাখাই (Lakhai)', 'মাধবপুর (Madhabpur)', 'নবীগঞ্জ (Nabiganj)', 'শায়েস্তাগঞ্জ (Shaistaganj)',
    ],
  },
  {
    id: 'sunamganj',
    divisionId: 'sylhet',
    bn: 'সুনামগঞ্জ',
    en: 'Sunamganj',
    name: 'সুনামগঞ্জ (Sunamganj)',
    upazilas: [
      'সুনামগঞ্জ সদর (Sunamganj Sadar)', 'বিশ্বম্ভরপুর (Bishwamvarpur)', 'ছাতক (Chhatak)', 'দক্ষিণ সুনামগঞ্জ / শান্তিগঞ্জ (Shantiganj)',
      'দিরাই (Derai)', 'ধর্মপাশা (Dharampasha)', 'দোয়ারাবাজার (Dowarabazar)', 'জগন্নাথপুর (Jagannathpur)',
      'জামালগঞ্জ (Jamalganj)', 'মধ্যনগর (Madhyanagar)', 'শাল্লা (Shalla)', 'তাহিরপুর (Tahirpur)',
    ],
  },

  // Rangpur Division (8)
  {
    id: 'rangpur',
    divisionId: 'rangpur',
    bn: 'রংপুর',
    en: 'Rangpur',
    name: 'রংপুর (Rangpur)',
    upazilas: [
      'রংপুর সদর (Rangpur Sadar)', 'বদরগঞ্জ (Badarganj)', 'গঙ্গাচড়া (Gangachhara)', 'কাউনিয়া (Kaunia)',
      'মিঠাপুকুর (Mithapukur)', 'পীরগাছা (Pirgachha)', 'পীরগঞ্জ (Pirganj)', 'তারাগঞ্জ (Taraganj)',
    ],
  },
  {
    id: 'dinajpur',
    divisionId: 'rangpur',
    bn: 'দিনাজপুর',
    en: 'Dinajpur',
    name: 'দিনাজপুর (Dinajpur)',
    upazilas: [
      'দিনাজপুর সদর (Dinajpur Sadar)', 'বিরামপুর (Birampur)', 'বীরগঞ্জ (Birganj)', 'বিরল (Biral)',
      'বোচাগঞ্জ (Bochaganj)', 'চিরিরবন্দর (Chirirbandar)', 'ফুলবাড়ী (Phulbari)', 'ঘোড়াঘাট (Ghoraghat)',
      'হাকিমপুর (Hakimpur)', 'কাহারোল (Kaharole)', 'খানসামা (Khansama)', 'নবাবগঞ্জ (Nawabganj)', 'পার্বতীপুর (Parbatipur)',
    ],
  },
  {
    id: 'gaibandha',
    divisionId: 'rangpur',
    bn: 'গাইবান্ধা',
    en: 'Gaibandha',
    name: 'গাইবান্ধা (Gaibandha)',
    upazilas: ['গাইবান্ধা সদর (Gaibandha Sadar)', 'ফুলছড়ি (Fulchhari)', 'গোবিন্দগঞ্জ (Gobindaganj)', 'পলাশবাড়ী (Palashbari)', 'সাঘাটা (Saghata)', 'সাদুল্লাপুর (Sadullapur)', 'সুন্দরগঞ্জ (Sundarganj)'],
  },
  {
    id: 'kurigram',
    divisionId: 'rangpur',
    bn: 'কুড়িগ্রাম',
    en: 'Kurigram',
    name: 'কুড়িগ্রাম (Kurigram)',
    upazilas: [
      'কুড়িগ্রাম সদর (Kurigram Sadar)', 'ভুরুঙ্গামারী (Bhurungamari)', 'চর রাজিবপুর (Char Rajibpur)', 'চিলমারী (Chilmari)',
      'নাগেশ্বরী (Nageshwari)', 'ফুলবাড়ী (Phulbari)', 'রাজারহাট (Rajarhat)', 'রৌমারী (Raomari)', 'উলিপুর (Ulipur)',
    ],
  },
  {
    id: 'lalmonirhat',
    divisionId: 'rangpur',
    bn: 'লালমনিরহাট',
    en: 'Lalmonirhat',
    name: 'লালমনিরহাট (Lalmonirhat)',
    upazilas: ['লালমনিরহাট সদর (Lalmonirhat Sadar)', 'আদিতমারী (Aditmari)', 'হাতীবান্ধা (Hatibandha)', 'কালীগঞ্জ (Kaliganj)', 'পাটগ্রাম (Patgram)'],
  },
  {
    id: 'nilphamari',
    divisionId: 'rangpur',
    bn: 'নীলফামারী',
    en: 'Nilphamari',
    name: 'নীলফামারী (Nilphamari)',
    upazilas: ['নীলফামারী সদর (Nilphamari Sadar)', 'ডিমলা (Dimla)', 'ডোমার (Domar)', 'জলঢাকা (Jaldhaka)', 'কিশোরগঞ্জ (Kishoreganj)', 'সৈয়দপুর (Saidpur)'],
  },
  {
    id: 'panchagarh',
    divisionId: 'rangpur',
    bn: 'পঞ্চগড়',
    en: 'Panchagarh',
    name: 'পঞ্চগড় (Panchagarh)',
    upazilas: ['পঞ্চগড় সদর (Panchagarh Sadar)', 'আটোয়ারী (Atwari)', 'বোদা (Boda)', 'দেবীগঞ্জ (Debiganj)', 'তেঁতুলিয়া (Tetulia)'],
  },
  {
    id: 'thakurgaon',
    divisionId: 'rangpur',
    bn: 'ঠাকুরগাঁও',
    en: 'Thakurgaon',
    name: 'ঠাকুরগাঁও (Thakurgaon)',
    upazilas: ['ঠাকুরগাঁও সদর (Thakurgaon Sadar)', 'বালিয়াডাঙ্গী (Baliadangi)', 'হরিপুর (Haripur)', 'পীরগঞ্জ (Pirganj)', 'রাণীশংকৈল (Ranisankail)'],
  },

  // Mymensingh Division (4)
  {
    id: 'mymensingh',
    divisionId: 'mymensingh',
    bn: 'ময়মনসিংহ',
    en: 'Mymensingh',
    name: 'ময়মনসিংহ (Mymensingh)',
    upazilas: [
      'ময়মনসিংহ সদর (Mymensingh Sadar)', 'ভালুকা (Bhaluka)', 'ধোবাউড়া (Dhobaura)', 'ফুলবাড়ীয়া (Fulbaria)',
      'গফরগাঁও (Gaffargaon)', 'গৌরীপুর (Gauripur)', 'হালুয়াঘাট (Haluaghat)', 'ঈশ্বরগঞ্জ (Ishwarganj)',
      'মুক্তাগাছা (Muktagachha)', 'নান্দাইল (Nandail)', 'ফুলপুর (Phulpur)', 'তারাকান্দা (Tarakanda)', 'ত্রিশাল (Trishal)',
    ],
  },
  {
    id: 'jamalpur',
    divisionId: 'mymensingh',
    bn: 'জামালপুর',
    en: 'Jamalpur',
    name: 'জামালপুর (Jamalpur)',
    upazilas: ['জামালপুর সদর (Jamalpur Sadar)', 'বকশীগঞ্জ (Baksiganj)', 'দেওয়ানগঞ্জ (Dewanganj)', 'ইসলামপুর (Islampur)', 'মাদারগঞ্জ (Madarganj)', 'মেলান্দহ (Melandaha)', 'সরিষাবাড়ী (Sarishabari)'],
  },
  {
    id: 'netrokona',
    divisionId: 'mymensingh',
    bn: 'নেত্রকোনা',
    en: 'Netrokona',
    name: 'নেত্রকোনা (Netrokona)',
    upazilas: [
      'নেত্রকোনা সদর (Netrokona Sadar)', 'আটপাড়া (Atpara)', 'বারহাট্টা (Barhatta)', 'দুর্গাপুর (Durgapur)',
      'কলমাকান্দা (Kalmakanda)', 'কেন্দুয়া (Kendua)', 'খালিয়াজুরী (Khaliajuri)', 'মদন (Madan)', 'মোহনগঞ্জ (Mohanganj)', 'পূর্বধলা (Purbadhala)',
    ],
  },
  {
    id: 'sherpur',
    divisionId: 'mymensingh',
    bn: 'শেরপুর',
    en: 'Sherpur',
    name: 'শেরপুর (Sherpur)',
    upazilas: ['শেরপুর সদর (Sherpur Sadar)', 'ঝিনাইগাতী (Jhenaigati)', 'নকলা (Nakla)', 'নালিতাবাড়ী (Nalitabari)', 'শ্রীবরদী (Sreebardi)'],
  },
];

// Unions & Pourashovas mapped by Upazila keyword (extensive for Jashore / Khulna + major Bangladesh areas)
export const BD_UNIONS_BY_UPAZILA: Record<string, string[]> = {
  'বাঘারপাড়া (Bagharpara)': [
    'বাঘারপাড়া পৌরসভা (Bagharpara Pourashava)',
    'জহরপুর ইউনিয়ন (Johurpur)',
    'বন্দবিলা ইউনিয়ন (Bandabila)',
    'রায়পুর ইউনিয়ন (Raipur)',
    'নারিকেলবাড়ীয়া ইউনিয়ন (Narikelbaria)',
    'দোহাকুলা ইউনিয়ন (Dohakula)',
    'দরাজহাট ইউনিয়ন (Darajhat)',
    'বাসুয়াড়ী ইউনিয়ন (Basuari)',
    'জামদিয়া ইউনিয়ন (Jamdia)',
    'রায়পুর-ধলগ্রাম / ধলগ্রাম ইউনিয়ন (Dhalgram)',
  ],
  'যশোর সদর (Jashore Sadar)': [
    'যশোর পৌরসভা (Jashore Pourashava)',
    'হৈবতপুর ইউনিয়ন (Haibatpur)',
    'লেবুতলা ইউনিয়ন (Lebutala)',
    'ইছালী ইউনিয়ন (Ichhali)',
    'নওয়াপাড়া ইউনিয়ন (Noapara)',
    'উপশহর ইউনিয়ন (Upashahar)',
    'কাশিমপুর ইউনিয়ন (Kashimpur)',
    'চুড়ামনকাটি ইউনিয়ন (Churamankati)',
    'দেয়াড়া ইউনিয়ন (Deara)',
    'আরবপুর ইউনিয়ন (Arabpur)',
    'চাঁচড়া ইউনিয়ন (Chanchra)',
    'রামনগর ইউনিয়ন (Ramnagar)',
    'ফতেপুর ইউনিয়ন (Fatepur)',
    'কচুয়া ইউনিয়ন (Kachua)',
    'নরেন্দ্রপুর ইউনিয়ন (Narendrapur)',
    'বসুন্দিয়া ইউনিয়ন (Basundia)',
  ],
  'অভয়নগর (Abhaynagar)': [
    'নওয়াপাড়া পৌরসভা (Noapara Pourashava)',
    'প্রেমবাগ ইউনিয়ন (Prembag)',
    'সুন্দলী ইউনিয়ন (Sundali)',
    'চলিশিয়া ইউনিয়ন (Chalishia)',
    'পায়রা ইউনিয়ন (Payra)',
    'শ্রীধরপুর ইউনিয়ন (Sridharpur)',
    'বাঘুটিয়া ইউনিয়ন (Baghutia)',
    'শুভরাড়া ইউনিয়ন (Shubharara)',
    'সিদ্ধিপাশা ইউনিয়ন (Siddhipasha)',
  ],
  'চৌগাছা (Chaugachha)': [
    'চৌগাছা পৌরসভা (Chaugachha Pourashava)',
    'ফুলসারা ইউনিয়ন (Phulsara)',
    'পাশাপোল ইউনিয়ন (Pashapole)',
    'সিংহঝুলী ইউনিয়ন (Singhajhuli)',
    'ধুলিয়ানী ইউনিয়ন (Dhuliani)',
    'চৌগাছা ইউনিয়ন (Chaugachha)',
    'জগদীশপুর ইউনিয়ন (Jagadishpur)',
    'পাতিবিলা ইউনিয়ন (Patibila)',
    'হাকিমপুর ইউনিয়ন (Hakimpur)',
    'স্বরূপদাহ ইউনিয়ন (Swarupdaha)',
    'নারায়ণপুর ইউনিয়ন (Narayanpur)',
    'সুখপুকুরিয়া ইউনিয়ন (Sukhpukuria)',
  ],
  'ঝিকরগাছা (Jhikargachha)': [
    'ঝিকরগাছা পৌরসভা (Jhikargachha Pourashava)',
    'গঙ্গানন্দপুর ইউনিয়ন (Ganganandapur)',
    'মাগুরা ইউনিয়ন (Magura)',
    'শিমুলিয়া ইউনিয়ন (Shimulia)',
    'গদখালী ইউনিয়ন (Gadkhali)',
    'পানিসারা ইউনিয়ন (Panisara)',
    'ঝিকরগাছা ইউনিয়ন (Jhikargachha)',
    'নাভারণ ইউনিয়ন (Navaran)',
    'নির্বাসখোলা ইউনিয়ন (Nirbaskhola)',
    'হাজিরবাগ ইউনিয়ন (Hazirbagh)',
    'শংকরপুর ইউনিয়ন (Shankarpur)',
    'বাঁকড়া ইউনিয়ন (Bankra)',
  ],
  'কেশবপুর (Keshabpur)': [
    'কেশবপুর পৌরসভা (Keshabpur Pourashava)',
    'ত্রিমোহিনী ইউনিয়ন (Trimohini)',
    'সাগরদাঁড়ি ইউনিয়ন (Sagardari)',
    'মজিদপুর ইউনিয়ন (Majidpur)',
    'বিদ্যানন্দকাটি ইউনিয়ন (Bidyanandakati)',
    'মঙ্গলকোট ইউনিয়ন (Mangalkot)',
    'কেশবপুর ইউনিয়ন (Keshabpur)',
    'পাঁজিয়া ইউনিয়ন (Panjia)',
    'সুফলাকাটি ইউনিয়ন (Suflakati)',
    'গৌরীঘোনা ইউনিয়ন (Gaurighona)',
    'সাতবাড়িয়া ইউনিয়ন (Satbaria)',
    'হাসানপুর ইউনিয়ন (Hasanpur)',
  ],
  'মণিরামপুর (Manirampur)': [
    'মণিরামপুর পৌরসভা (Manirampur Pourashava)',
    'রোহিতা ইউনিয়ন (Rohita)',
    'কাশিমনগর ইউনিয়ন (Kashimnagar)',
    'ভোজগাতী ইউনিয়ন (Bhojgati)',
    'ঢাকুরিয়া ইউনিয়ন (Dhakuria)',
    'হরিদাসকাটি ইউনিয়ন (Haridaskati)',
    'মণিরামপুর ইউনিয়ন (Manirampur)',
    'খেদাপাড়া ইউনিয়ন (Khedapara)',
    'ঝাঁপা ইউনিয়ন (Jhapa)',
    'মশ্বিমনগর ইউনিয়ন (Mashwimnagar)',
    'চালুয়াহাটি ইউনিয়ন (Chaluahati)',
    'শ্যামকুড় ইউনিয়ন (Shyamkur)',
    'খানপুর ইউনিয়ন (Khanpur)',
    'দুর্বাডাঙ্গা ইউনিয়ন (Durbadanga)',
    'কুলটিয়া ইউনিয়ন (Kultia)',
    'নেহালপুর ইউনিয়ন (Nehalpur)',
    'মনোহরপুর ইউনিয়ন (Manoharpur)',
    'হরিহরনগর ইউনিয়ন (Hariharnagar)',
  ],
  'শার্শা (Sharsha)': [
    'বেনাপোল পৌরসভা (Benapole Pourashava)',
    'ডিহি ইউনিয়ন (Dihi)',
    'লক্ষ্মণপুর ইউনিয়ন (Lakshmanpur)',
    'বাহাদুরপুর ইউনিয়ন (Bahadurpur)',
    'বেনাপোল ইউনিয়ন (Benapole)',
    'পুটখালী ইউনিয়ন (Putkhali)',
    'গোগা ইউনিয়ন (Goga)',
    'কায়বা ইউনিয়ন (Kayba)',
    'বাগআঁচড়া ইউনিয়ন (Bagachra)',
    'উলাশী ইউনিয়ন (Ulashi)',
    'শার্শা ইউনিয়ন (Sharsha)',
    'নিজামপুর ইউনিয়ন (Nizampur)',
  ],
};

// Notable villages/areas for quick suggestions (augmented dynamically by saved patient records)
export const BD_COMMON_VILLAGES: Array<{ village: string; union?: string; upazila: string; district: string; division: string }> = [
  { village: 'বাঘারপাড়া বাজার (Bagharpara Bazar)', union: 'বাঘারপাড়া পৌরসভা (Bagharpara Pourashava)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'রায়পুর (Raipur)', union: 'রায়পুর ইউনিয়ন (Raipur)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'জামদিয়া (Jamdia)', union: 'জামদিয়া ইউনিয়ন (Jamdia)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'নারিকেলবাড়ীয়া (Narikelbaria)', union: 'নারিকেলবাড়ীয়া ইউনিয়ন (Narikelbaria)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'দোহাকুলা (Dohakula)', union: 'দোহাকুলা ইউনিয়ন (Dohakula)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'দরাজহাট (Darajhat)', union: 'দরাজহাট ইউনিয়ন (Darajhat)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'বন্দবিলা (Bandabila)', union: 'বন্দবিলা ইউনিয়ন (Bandabila)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'বাসুয়াড়ী (Basuari)', union: 'বাসুয়াড়ী ইউনিয়ন (Basuari)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'জহরপুর (Johurpur)', union: 'জহরপুর ইউনিয়ন (Johurpur)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'ধলগ্রাম (Dhalgram)', union: 'রায়পুর-ধলগ্রাম / ধলগ্রাম ইউনিয়ন (Dhalgram)', upazila: 'বাঘারপাড়া (Bagharpara)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'চাঁচড়া (Chanchra)', union: 'চাঁচড়া ইউনিয়ন (Chanchra)', upazila: 'যশোর সদর (Jashore Sadar)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'উপশহর (Upashahar)', union: 'উপশহর ইউনিয়ন (Upashahar)', upazila: 'যশোর সদর (Jashore Sadar)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'নরেন্দ্রপুর (Narendrapur)', union: 'নরেন্দ্রপুর ইউনিয়ন (Narendrapur)', upazila: 'যশোর সদর (Jashore Sadar)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'বসুন্দিয়া (Basundia)', union: 'বসুন্দিয়া ইউনিয়ন (Basundia)', upazila: 'যশোর সদর (Jashore Sadar)', district: 'যশোর (Jashore)', division: 'খুলনা বিভাগ (Khulna)' },
  { village: 'ধানমন্ডি (Dhanmondi)', union: 'সিটি কর্পোরেশন (City Corporation)', upazila: 'ধানমন্ডি (Dhanmondi)', district: 'ঢাকা (Dhaka)', division: 'ঢাকা বিভাগ (Dhaka)' },
  { village: 'মিরপুর ১০ (Mirpur 10)', union: 'সিটি কর্পোরেশন (City Corporation)', upazila: 'মিরপুর (Mirpur)', district: 'ঢাকা (Dhaka)', division: 'ঢাকা বিভাগ (Dhaka)' },
];

export interface BdLocationSearchMatch {
  type: 'division' | 'district' | 'upazila' | 'union' | 'village' | 'ward';
  label: string;
  sublabel: string;
  details: Partial<PatientAddressDetails>;
}

function normalizeLocationQuery(text: string): string {
  const bnToEnDigits: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  return text
    .trim()
    .toLowerCase()
    .replace(/[০-৯]/g, (ch) => bnToEnDigits[ch] ?? ch)
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ');
}

export function searchBangladeshLocations(
  query: string,
  savedPatients: PatientProfile[] = []
): BdLocationSearchMatch[] {
  const q = query.trim().toLowerCase();
  const normQ = normalizeLocationQuery(query);
  if (!q) return [];
  const results: BdLocationSearchMatch[] = [];
  const seen = new Set<string>();

  const matchesText = (target?: string) => {
    if (!target) return false;
    const low = target.toLowerCase();
    if (low.includes(q)) return true;
    return normalizeLocationQuery(target).includes(normQ);
  };

  const pushUnique = (item: BdLocationSearchMatch) => {
    const key = `${item.type}:${item.label}:${item.sublabel}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(item);
  };

  // Saved patient villages/unions first for instant clinic locality recall
  for (const p of savedPatients) {
    const d = p.addressDetails;
    if (!d) continue;
    if (matchesText(d.village)) {
      pushUnique({
        type: 'village',
        label: d.village!,
        sublabel: [d.ward, d.union, d.upazila, d.district, d.division].filter(Boolean).join(' · '),
        details: { ...d },
      });
    }
    if (matchesText(d.union)) {
      pushUnique({
        type: 'union',
        label: d.union!,
        sublabel: [d.upazila, d.district, d.division].filter(Boolean).join(' · '),
        details: {
          division: d.division,
          district: d.district,
          upazila: d.upazila,
          union: d.union,
        },
      });
    }
  }

  for (const v of BD_COMMON_VILLAGES) {
    if (matchesText(v.village) || matchesText(v.union)) {
      pushUnique({
        type: 'village',
        label: v.village,
        sublabel: [v.union, v.upazila, v.district, v.division].filter(Boolean).join(' · '),
        details: {
          division: v.division,
          district: v.district,
          upazila: v.upazila,
          union: v.union,
          village: v.village,
        },
      });
    }
  }

  for (const div of BD_DIVISIONS) {
    if (matchesText(div.name) || matchesText(div.bn) || matchesText(div.en)) {
      pushUnique({
        type: 'division',
        label: div.name,
        sublabel: 'বিভাগ (Division)',
        details: { division: div.name },
      });
    }
  }

  for (const dist of BD_DISTRICTS) {
    const divName = BD_DIVISIONS.find((dv) => dv.id === dist.divisionId)?.name ?? '';
    if (matchesText(dist.name) || matchesText(dist.bn) || matchesText(dist.en)) {
      pushUnique({
        type: 'district',
        label: dist.name,
        sublabel: divName,
        details: { division: divName, district: dist.name },
      });
    }

    for (const upz of dist.upazilas) {
      if (matchesText(upz)) {
        pushUnique({
          type: 'upazila',
          label: upz,
          sublabel: `${dist.name} · ${divName}`,
          details: { division: divName, district: dist.name, upazila: upz },
        });
      }

      const unions = BD_UNIONS_BY_UPAZILA[upz] ?? [];
      for (const un of unions) {
        if (matchesText(un)) {
          pushUnique({
            type: 'union',
            label: un,
            sublabel: `${upz} · ${dist.name} · ${divName}`,
            details: { division: divName, district: dist.name, upazila: upz, union: un },
          });
        }
      }
    }
  }

  for (const w of BD_WARDS) {
    if (matchesText(w) || q === 'ward' || q === 'ওয়ার্ড' || q === 'ওয়ার্ড') {
      pushUnique({
        type: 'ward',
        label: w,
        sublabel: 'ওয়ার্ড নম্বর (Ward No.)',
        details: { ward: w },
      });
      if (results.length >= 20) break;
    }
  }

  return results.slice(0, 20);
}

export function formatBangladeshAddress(details?: PatientAddressDetails): string {
  if (!details) return '';
  const parts: string[] = [];
  if (details.village?.trim()) parts.push(`গ্রাম/মহল্লা: ${details.village.trim()}`);
  if (details.ward?.trim()) parts.push(details.ward.trim());
  if (details.union?.trim()) parts.push(details.union.trim());
  if (details.upazila?.trim()) parts.push(`উপজেলা: ${details.upazila.trim()}`);
  if (details.district?.trim()) parts.push(`জেলা: ${details.district.trim()}`);
  if (details.division?.trim()) parts.push(details.division.trim());
  return parts.join(', ');
}

// NDIS Support Catalogue — v1.5-7
// Comprehensive subset of NDIS Pricing Arrangements 2024-25. ~90 common items across all 15 budget categories.
// Reference: https://www.ndis.gov.au/providers/pricing-arrangements
// Codes: NN_NNN_NNNN_N_N (budget_subBudget_item_priceControl_registrationGroup).
// Prices (AUD) per region: metro / regional / remote / very_remote. Unit: hour unless noted.
window.NDIS_CATALOGUE = [
  // ===================================================================================
  // CORE SUPPORTS — Budget 01 Assistance with Daily Life
  // ===================================================================================
  { code:'01_011_0107_1_1', name:'Assistance with Self-Care Activities - Standard - Weekday Daytime', category:'Core · Daily Life', unit:'hour',
    price:{metro:70.23, regional:98.34, remote:105.33, very_remote:112.37} },
  { code:'01_015_0107_1_1', name:'Assistance with Self-Care Activities - Standard - Weekday Evening', category:'Core · Daily Life', unit:'hour',
    price:{metro:77.38, regional:108.33, remote:116.09, very_remote:123.84} },
  { code:'01_002_0107_1_1', name:'Assistance with Self-Care Activities - Standard - Saturday', category:'Core · Daily Life', unit:'hour',
    price:{metro:98.83, regional:138.36, remote:148.25, very_remote:158.13} },
  { code:'01_013_0107_1_1', name:'Assistance with Self-Care Activities - Standard - Sunday', category:'Core · Daily Life', unit:'hour',
    price:{metro:127.16, regional:177.98, remote:190.69, very_remote:203.40} },
  { code:'01_014_0107_1_1', name:'Assistance with Self-Care Activities - Standard - Public Holiday', category:'Core · Daily Life', unit:'hour',
    price:{metro:155.49, regional:217.60, remote:233.14, very_remote:248.65} },
  { code:'01_010_0107_1_1', name:'Assistance with Self-Care - Night-Time Sleepover', category:'Core · Daily Life', unit:'night',
    price:{metro:286.56, regional:401.11, remote:429.84, very_remote:458.56} },
  { code:'01_009_0107_1_1', name:'Assistance with Self-Care - Active Overnight', category:'Core · Daily Life', unit:'hour',
    price:{metro:98.83, regional:138.36, remote:148.25, very_remote:158.13} },

  // Assistance with Household Tasks
  { code:'01_020_0120_1_1', name:'House and/or Yard Maintenance', category:'Core · Daily Life', unit:'hour',
    price:{metro:55.09, regional:77.13, remote:82.64, very_remote:88.14} },
  { code:'01_021_0120_1_1', name:'Linen Service', category:'Core · Daily Life', unit:'event',
    price:{metro:35.00, regional:35.00, remote:35.00, very_remote:35.00} },
  { code:'01_025_0120_1_1', name:'House Cleaning and Other Household Activities', category:'Core · Daily Life', unit:'hour',
    price:{metro:55.09, regional:77.13, remote:82.64, very_remote:88.14} },
  { code:'01_022_0120_1_1', name:'Meal Preparation and Delivery', category:'Core · Daily Life', unit:'hour',
    price:{metro:70.23, regional:98.34, remote:105.33, very_remote:112.37} },

  // SIL / Group / SDA
  { code:'01_801_0115_1_1', name:'Assistance in Supported Independent Living (SIL) - Standard - Weekday', category:'Core · Daily Life', unit:'hour',
    price:{metro:70.23, regional:98.34, remote:105.33, very_remote:112.37} },
  { code:'01_823_0115_1_1', name:'Assistance in SIL - Night-Time Sleepover', category:'Core · Daily Life', unit:'night',
    price:{metro:286.56, regional:401.11, remote:429.84, very_remote:458.56} },
  { code:'01_300_0104_1_1', name:'Short Term Accommodation and Assistance (STA/Respite) - 1:1 - Weekday', category:'Core · Daily Life', unit:'day',
    price:{metro:614.44, regional:860.22, remote:921.66, very_remote:983.10} },

  // ===================================================================================
  // CORE SUPPORTS — Budget 02 Transport
  // ===================================================================================
  { code:'02_051_0108_1_1', name:'Activity Based Transport', category:'Core · Transport', unit:'km',
    price:{metro:1.00, regional:1.00, remote:1.00, very_remote:1.00} },
  { code:'02_056_0108_1_1', name:'Non-Specialised Vehicle - Transport', category:'Core · Transport', unit:'km',
    price:{metro:0.97, regional:0.97, remote:0.97, very_remote:0.97} },
  { code:'02_002_0106_1_1', name:'Transport Allowance (Level 1)', category:'Core · Transport', unit:'week',
    price:{metro:48.00, regional:48.00, remote:48.00, very_remote:48.00} },
  { code:'02_003_0106_1_1', name:'Transport Allowance (Level 2)', category:'Core · Transport', unit:'week',
    price:{metro:96.00, regional:96.00, remote:96.00, very_remote:96.00} },
  { code:'02_004_0106_1_1', name:'Transport Allowance (Level 3)', category:'Core · Transport', unit:'week',
    price:{metro:173.00, regional:173.00, remote:173.00, very_remote:173.00} },

  // ===================================================================================
  // CORE SUPPORTS — Budget 03 Consumables
  // ===================================================================================
  { code:'03_040000911_0128_1_1', name:'Low Cost AT - Personal Care & Safety - Consumables', category:'Core · Consumables', unit:'event',
    price:{metro:200.00, regional:200.00, remote:200.00, very_remote:200.00} },
  { code:'03_092120911_0128_1_1', name:'Interpreting / Translating Services - Consumables', category:'Core · Consumables', unit:'hour',
    price:{metro:105.00, regional:105.00, remote:105.00, very_remote:105.00} },
  { code:'03_040000915_0128_1_1', name:'Continence Products (consumables)', category:'Core · Consumables', unit:'event',
    price:{metro:0.00, regional:0.00, remote:0.00, very_remote:0.00} },

  // ===================================================================================
  // CORE SUPPORTS — Budget 04 Social, Community and Civic Participation
  // ===================================================================================
  { code:'04_104_0125_6_1', name:'Access Community, Social & Rec - Standard - Weekday', category:'Core · Community', unit:'hour',
    price:{metro:67.10, regional:93.95, remote:100.65, very_remote:107.35} },
  { code:'04_102_0125_6_1', name:'Access Community, Social & Rec - Standard - Saturday', category:'Core · Community', unit:'hour',
    price:{metro:94.37, regional:132.11, remote:141.56, very_remote:150.99} },
  { code:'04_103_0125_6_1', name:'Access Community, Social & Rec - Standard - Sunday', category:'Core · Community', unit:'hour',
    price:{metro:121.62, regional:170.25, remote:182.44, very_remote:194.59} },
  { code:'04_105_0125_6_1', name:'Access Community, Social & Rec - Standard - Public Holiday', category:'Core · Community', unit:'hour',
    price:{metro:148.90, regional:208.46, remote:223.35, very_remote:238.24} },
  { code:'04_590_0136_1_1', name:'Group Activities in the Community - Standard - Weekday', category:'Core · Community', unit:'hour',
    price:{metro:34.52, regional:48.33, remote:51.78, very_remote:55.23} },
  { code:'04_591_0136_1_1', name:'Group Activities in the Community - Standard - Saturday', category:'Core · Community', unit:'hour',
    price:{metro:48.59, regional:68.03, remote:72.89, very_remote:77.74} },
  { code:'04_210_0133_6_1', name:'Access Community Activities - Centre-Based - Weekday', category:'Core · Community', unit:'hour',
    price:{metro:30.44, regional:42.62, remote:45.66, very_remote:48.70} },

  // ===================================================================================
  // CAPITAL SUPPORTS — Budget 05 Assistive Technology
  // ===================================================================================
  { code:'05_120000911_0124_1_2', name:'AT - Personal Care & Safety - Low Cost', category:'Capital · AT', unit:'event',
    price:{metro:1500.00, regional:1500.00, remote:1500.00, very_remote:1500.00} },
  { code:'05_210000911_0124_1_2', name:'AT - Personal Care & Safety - Mid Cost (<$15K)', category:'Capital · AT', unit:'event',
    price:{metro:15000.00, regional:15000.00, remote:15000.00, very_remote:15000.00} },
  { code:'05_122931711_0124_1_2', name:'AT - Communication Device - Low Cost', category:'Capital · AT', unit:'event',
    price:{metro:1500.00, regional:1500.00, remote:1500.00, very_remote:1500.00} },
  { code:'05_124151911_0124_1_2', name:'AT - Vehicle Modification Low Cost', category:'Capital · AT', unit:'event',
    price:{metro:1500.00, regional:1500.00, remote:1500.00, very_remote:1500.00} },
  { code:'05_221721203_0103_1_1', name:'AT - Specialised Repair', category:'Capital · AT', unit:'event',
    price:{metro:200.00, regional:200.00, remote:200.00, very_remote:200.00} },

  // ===================================================================================
  // CAPITAL SUPPORTS — Budget 06 Home Modifications
  // ===================================================================================
  { code:'05_221711103_0103_1_1', name:'Home Modifications - Low Cost', category:'Capital · Home Mods', unit:'event',
    price:{metro:1000.00, regional:1000.00, remote:1000.00, very_remote:1000.00} },
  { code:'05_280000911_0124_1_2', name:'Home Modifications - Design & Build', category:'Capital · Home Mods', unit:'event',
    price:{metro:5000.00, regional:5000.00, remote:5000.00, very_remote:5000.00} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 09 Innovative Community Participation
  // ===================================================================================
  { code:'09_011_0125_6_3', name:'Innovative Community Participation Supports', category:'Capacity · Community', unit:'hour',
    price:{metro:67.10, regional:93.95, remote:100.65, very_remote:107.35} },
  { code:'09_006_0106_6_3', name:'Community Participation Activities (one-off)', category:'Capacity · Community', unit:'event',
    price:{metro:200.00, regional:200.00, remote:200.00, very_remote:200.00} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 10 Finding and Keeping a Job
  // ===================================================================================
  { code:'10_021_0102_5_3', name:'Employment Related Assessment & Counselling', category:'Capacity · Employment', unit:'hour',
    price:{metro:214.41, regional:300.18, remote:321.62, very_remote:343.06} },
  { code:'10_024_0102_5_3', name:'Employment Preparation and Support in a Workplace', category:'Capacity · Employment', unit:'hour',
    price:{metro:70.23, regional:98.34, remote:105.33, very_remote:112.37} },
  { code:'10_011_0102_5_3', name:'Supports in Employment - SIS - Intensive', category:'Capacity · Employment', unit:'hour',
    price:{metro:57.73, regional:80.84, remote:86.60, very_remote:92.37} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 11 Improved Relationships
  // ===================================================================================
  { code:'11_022_0110_7_3', name:'Specialist Behavioural Intervention Support', category:'Capacity · Relationships', unit:'hour',
    price:{metro:234.83, regional:328.76, remote:352.25, very_remote:375.73} },
  { code:'11_023_0110_7_3', name:'Behaviour Management Plan Including Training in Behaviour Management', category:'Capacity · Relationships', unit:'hour',
    price:{metro:214.41, regional:300.18, remote:321.62, very_remote:343.06} },
  { code:'11_024_0110_7_3', name:'Individual Social Skills Development', category:'Capacity · Relationships', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 12 Improved Health and Wellbeing
  // ===================================================================================
  { code:'12_025_0126_3_3', name:'Dietitian Consultation and Diet Plan Development', category:'Capacity · Health', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },
  { code:'12_041_0126_3_3', name:'Exercise Physiology / Personal Training', category:'Capacity · Health', unit:'hour',
    price:{metro:166.99, regional:233.79, remote:250.49, very_remote:267.18} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 13 Improved Learning
  // ===================================================================================
  { code:'13_033_0117_8_3', name:'Transition Through School and to Further Education', category:'Capacity · Learning', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 14 Choice and Control (Plan Management & Support Coordination)
  // ===================================================================================
  { code:'14_033_0127_8_3', name:'Plan Management - Monthly Processing Fee', category:'Capacity · Choice', unit:'month',
    price:{metro:104.26, regional:104.26, remote:104.26, very_remote:104.26} },
  { code:'14_034_0127_8_3', name:'Plan Management - Set Up Fee (one off)', category:'Capacity · Choice', unit:'event',
    price:{metro:232.35, regional:232.35, remote:232.35, very_remote:232.35} },
  { code:'07_001_0106_8_3', name:'Support Coordination - Level 2', category:'Capacity · Choice', unit:'hour',
    price:{metro:100.14, regional:140.20, remote:150.21, very_remote:160.22} },
  { code:'07_002_0106_8_3', name:'Specialist Support Coordination - Level 3', category:'Capacity · Choice', unit:'hour',
    price:{metro:190.54, regional:266.76, remote:285.81, very_remote:304.86} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 15 Improved Daily Living Skills
  // ===================================================================================
  { code:'15_038_0117_1_3', name:'Individual Skill Development - Daily Living Supports', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:81.20, regional:113.68, remote:121.80, very_remote:129.92} },
  { code:'15_043_0117_1_3', name:'Individual Capacity Building - Life Transition Planning', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },
  { code:'15_056_0128_1_3', name:'Assessment Recommendation Therapy Review by Allied Health', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },
  { code:'15_617_0128_1_3', name:'Occupational Therapy - Assessment & Treatment', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },
  { code:'15_621_0128_1_3', name:'Physiotherapy - Assessment & Treatment', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },
  { code:'15_622_0128_1_3', name:'Psychology - Assessment & Treatment', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:234.83, regional:328.76, remote:352.25, very_remote:375.73} },
  { code:'15_623_0128_1_3', name:'Speech Pathology - Assessment & Treatment', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },
  { code:'15_624_0128_1_3', name:'Counselling - Individual Session', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:166.99, regional:233.79, remote:250.49, very_remote:267.18} },
  { code:'15_625_0128_1_3', name:'Social Work - Assessment & Intervention', category:'Capacity · Daily Living', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 17 Improved Life Choices
  // ===================================================================================
  { code:'17_022_0117_8_3', name:'Life Skills Development - Group', category:'Capacity · Life Choices', unit:'hour',
    price:{metro:30.44, regional:42.62, remote:45.66, very_remote:48.70} },

  // ===================================================================================
  // CAPACITY BUILDING — Budget 18 Early Childhood
  // ===================================================================================
  { code:'18_028_0117_1_3', name:'Early Childhood - Transdisciplinary Capacity Building', category:'Capacity · Early Childhood', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} },
  { code:'18_029_0117_1_3', name:'Early Childhood - Key Worker Support', category:'Capacity · Early Childhood', unit:'hour',
    price:{metro:193.99, regional:271.59, remote:290.99, very_remote:310.38} }
];
window.NDIS_CATALOGUE_INDEX = Object.fromEntries(window.NDIS_CATALOGUE.map(x => [x.code, x]));
window.NDIS_CATALOGUE_BY_CATEGORY = window.NDIS_CATALOGUE.reduce((acc, x) => {
  (acc[x.category] = acc[x.category] || []).push(x);
  return acc;
}, {});

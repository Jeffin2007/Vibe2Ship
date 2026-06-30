/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Cascading Geographic Data for India (Tamil Nadu Focused)
export interface Taluk {
  name: string;
  towns: string[];
}

export interface District {
  name: string;
  taluks: Taluk[];
}

export interface State {
  name: string;
  districts: District[];
}

export const CASCADING_LOCATIONS: State[] = [
  {
    name: "Tamil Nadu",
    districts: [
      {
        name: "Chennai",
        taluks: [
          { name: "Mylapore", towns: ["Mylapore", "Mandaveli", "Santhome", "Alwarpet"] },
          { name: "Egmore", towns: ["Egmore", "Nungambakkam", "Kilpauk", "Chetpet"] },
          { name: "Guindy", towns: ["Guindy", "Saidapet", "Ekkatuthangal", "Kotturpuram"] },
          { name: "Velachery", towns: ["Velachery", "Adyar", "Thiruvanmiyur", "Taramani"] },
          { name: "Ambattur", towns: ["Ambattur", "Padi", "Mogappair", "Mannurpet"] }
        ]
      },
      {
        name: "Coimbatore",
        taluks: [
          { name: "Coimbatore South", towns: ["Ramanathapuram", "Singanallur", "Puliyakulam", "Podanur"] },
          { name: "Coimbatore North", towns: ["Ganapathy", "Saravanampatti", "Thudiyalur", "Kavundampalayam"] },
          { name: "Pollachi", towns: ["Pollachi Town", "Zamin Uthukuli", "Suleeswaranpatti"] },
          { name: "Mettupalayam", towns: ["Mettupalayam Town", "Karamadai", "Sirumugai"] }
        ]
      },
      {
        name: "Madurai",
        taluks: [
          { name: "Madurai South", towns: ["Madurai Central", "Kavanur", "Avaniapuram"] },
          { name: "Madurai North", towns: ["Tallakulam", "Koodal Nagar", "Anaiyur"] },
          { name: "Thirumangalam", towns: ["Thirumangalam Town", "T.Kallupatti", "Kappalur"] },
          { name: "Melur", towns: ["Melur Town", "Therkutheru", "Kottampatti"] }
        ]
      },
      {
        name: "Tiruchirappalli",
        taluks: [
          { name: "Srirangam", towns: ["Srirangam Island", "Thiruvanaikoil", "Jeeyapuram"] },
          { name: "Lalgudi", towns: ["Lalgudi Town", "Pullambadi", "Anbil"] },
          { name: "Tiruchirappalli West", towns: ["Thillai Nagar", "Woraiyur", "Cantonment"] },
          { name: "Thiruverumbur", towns: ["Thiruverumbur Town", "Kailasapuram", "BHEL Township"] }
        ]
      }
    ]
  },
  {
    name: "Kerala",
    districts: [
      {
        name: "Thiruvananthapuram",
        taluks: [
          { name: "Thiruvananthapuram", towns: ["Pattom", "Palayam", "East Fort"] },
          { name: "Neyyattinkara", towns: ["Neyyattinkara Town", "Balaramapuram"] }
        ]
      }
    ]
  },
  {
    name: "Karnataka",
    districts: [
      {
        name: "Bengaluru Urban",
        taluks: [
          { name: "Bengaluru North", towns: ["Yelahanka", "Hebbal", "Malleshwaram"] },
          { name: "Bengaluru South", towns: ["Jayanagar", "JP Nagar", "Banashankari"] }
        ]
      }
    ]
  }
];

// Department & Issue Classification Taxonomy based on Tamil Nadu CMO Helpline
export interface IssueCategory {
  id: string;
  name: string;
  typicalSlaHours: number;
}

export interface SubDepartment {
  name: string;
  categories: IssueCategory[];
}

export interface PrimaryDepartment {
  name: string;
  subDepartments: SubDepartment[];
}

export const DEPARTMENTS_TAXONOMY: PrimaryDepartment[] = [
  {
    name: "Revenue & Disaster Management",
    subDepartments: [
      {
        name: "Land Administration & Records",
        categories: [
          { id: "patta_transfer", name: "Grievance regarding Patta Transfer delays", typicalSlaHours: 72 },
          { id: "land_encroachment", name: "Illegal Land Encroachment on public property", typicalSlaHours: 48 },
          { id: "boundary_dispute", name: "Land Boundary survey and dispute resolution", typicalSlaHours: 120 }
        ]
      },
      {
        name: "Certificates & Social Security Schemes",
        categories: [
          { id: "community_cert", name: "Delay in Community/Income/Nativity Certificates", typicalSlaHours: 48 },
          { id: "old_age_pension", name: "Non-disbursement of Old Age Pension (OAP)", typicalSlaHours: 96 }
        ]
      },
      {
        name: "Disaster Management",
        categories: [
          { id: "disaster_relief", name: "Disaster damage relief fund claims", typicalSlaHours: 24 },
          { id: "flood_reporting", name: "Water logging and storm warnings", typicalSlaHours: 12 }
        ]
      }
    ]
  },
  {
    name: "Municipal Administration & Water Supply (MAWS)",
    subDepartments: [
      {
        name: "Water Supply & Sewerage",
        categories: [
          { id: "water_scarcity", name: "Drinking water supply scarcity or contamination", typicalSlaHours: 24 },
          { id: "sewerage_overflow", name: "Underground sewerage drainage overflow or blockage", typicalSlaHours: 12 },
          { id: "water_leak", name: "Drinking water pipe leakages in mains", typicalSlaHours: 12 },
          { id: "blocked_drain", name: "Blocked drains and wastewater backup", typicalSlaHours: 12 }
        ]
      },
      {
        name: "Solid Waste Management",
        categories: [
          { id: "garbage_accumulation", name: "Non-clearance of public garbage bins", typicalSlaHours: 24 },
          { id: "waste_dumping", name: "Illegal dumping of debris / commercial waste", typicalSlaHours: 48 }
        ]
      },
      {
        name: "Street Lighting & Water Logging",
        categories: [
          { id: "streetlight_non_functional", name: "Streetlights not burning or damaged lamps", typicalSlaHours: 24 },
          { id: "streetlight_cable", name: "Exposed streetlight wiring/hazards", typicalSlaHours: 8 },
          { id: "water_logging", name: "Water logging on streets and public pathways", typicalSlaHours: 12 }
        ]
      }
    ]
  },
  {
    name: "Police Department",
    subDepartments: [
      {
        name: "Law & Order",
        categories: [
          { id: "law_and_order", name: "Law and order complaints or security concerns", typicalSlaHours: 8 },
          { id: "public_nuisance", name: "Nuisance in public places, loudspeakers, drinking", typicalSlaHours: 4 },
          { id: "patrol_request", name: "Need for active police night patrolling in locality", typicalSlaHours: 24 }
        ]
      },
      {
        name: "Traffic & Citizen Safety",
        categories: [
          { id: "traffic_congestion", name: "Frequent congestion due to illegal parking", typicalSlaHours: 12 },
          { id: "signal_fault", name: "Faulty traffic signals causing hazards", typicalSlaHours: 6 },
          { id: "traffic_violation", name: "Report general traffic violations online", typicalSlaHours: 4 }
        ]
      },
      {
        name: "Person & Property Records",
        categories: [
          { id: "missing_person", name: "Missing persons or search assistance reporting", typicalSlaHours: 12 },
          { id: "stolen_property", name: "Stolen property / robbery / vehicle theft", typicalSlaHours: 24 }
        ]
      }
    ]
  },
  {
    name: "Public Works & Road Issues (PWD)",
    subDepartments: [
      {
        name: "Roads, Highways & Bridges Maintenance",
        categories: [
          { id: "pothole", name: "Severe potholes on state highways or arterial roads", typicalSlaHours: 48 },
          { id: "bridge_damage", name: "Structural cracks in flyovers/subways/bridges", typicalSlaHours: 24 },
          { id: "road_pavement_damage", name: "Broken or damaged pavements, sidewalks, and kerbs", typicalSlaHours: 48 },
          { id: "broken_speedbump", name: "Unmarked, non-standard, or broken speed bumps", typicalSlaHours: 48 }
        ]
      },
      {
        name: "Water Resources (Irrigation)",
        categories: [
          { id: "canal_blockage", name: "Blockage in irrigation canals or supply channels", typicalSlaHours: 72 },
          { id: "lake_bund_weak", name: "Weak lake bunds posing flood risks to village/town", typicalSlaHours: 24 }
        ]
      }
    ]
  },
  {
    name: "Social Welfare & Women Empowerment",
    subDepartments: [
      {
        name: "Welfare and Protection Services",
        categories: [
          { id: "women_safety", name: "Matters concerning protection, safety, or rights of women", typicalSlaHours: 12 },
          { id: "child_senior_welfare", name: "Protection, welfare, or rights of children and senior citizens", typicalSlaHours: 24 }
        ]
      }
    ]
  },
  {
    name: "Public Health and Family Welfare",
    subDepartments: [
      {
        name: "Public Health Facilities",
        categories: [
          { id: "phc_non_avail", name: "Absence of medical staff at Primary Health Centre", typicalSlaHours: 24 },
          { id: "medicine_shortage", name: "Shortage of essential medicines at Govt Hospital", typicalSlaHours: 24 },
          { id: "medical_facility", name: "Complaints regarding public health services or hygiene in clinics", typicalSlaHours: 48 }
        ]
      },
      {
        name: "Sanitation & Disease Control",
        categories: [
          { id: "mosquito_breeding", name: "Stagnant drainage leading to high mosquito breeding", typicalSlaHours: 24 },
          { id: "food_adulteration", name: "Sale of adulterated/unhygienic food items locally", typicalSlaHours: 12 }
        ]
      }
    ]
  },
  {
    name: "Electricity (TANGEDCO)",
    subDepartments: [
      {
        name: "Power Supply & Outages",
        categories: [
          { id: "power_outage", name: "Prolonged power outage or frequent load shedding", typicalSlaHours: 4 },
          { id: "electrical_hazard", name: "Electrical safety hazards, sparking transformers, or dangling cables", typicalSlaHours: 8 }
        ]
      },
      {
        name: "Billing & Metering",
        categories: [
          { id: "billing_complaint", name: "Billing disputes or incorrect meter readings", typicalSlaHours: 48 }
        ]
      }
    ]
  },
  {
    name: "School Education Department",
    subDepartments: [
      {
        name: "School Infrastructure & Facilities",
        categories: [
          { id: "school_bldg_damage", name: "Damaged class buildings/ceilings in Govt Schools", typicalSlaHours: 48 },
          { id: "midday_meal", name: "Grievances in Mid-day Meal Scheme quality", typicalSlaHours: 12 },
          { id: "sanitation_school", name: "Poor toilet hygiene/drinking water in Govt school", typicalSlaHours: 24 }
        ]
      }
    ]
  },
  {
    name: "Directorate of Vigilance & Anti-Corruption (DVAC)",
    subDepartments: [
      {
        name: "Public Service Integrity & Anti-Corruption Desk",
        categories: [
          { id: "bribery", name: "Grievance regarding bribery / demand for illegal gratification", typicalSlaHours: 120 },
          { id: "corruption_records", name: "Official malpractice, falsification, or manipulation of records", typicalSlaHours: 168 },
          { id: "fund_misappropriation", name: "Misappropriation or siphoning of public scheme / asset funds", typicalSlaHours: 168 }
        ]
      }
    ]
  }
];

/**
 * Determines whether a given issue category ID is considered a 'Public' infrastructure issue,
 * versus a 'Private' personal/confidential grievance (like corruption, personal schemes, nuisance, land disputes etc.)
 */
export function isIssuePublic(category: string | undefined): boolean {
  if (!category) return true; // Default legacy issues to public for backward compatibility
  
  const publicCategories = [
    'pothole',
    'water_leak',
    'water_scarcity',
    'sewerage_overflow',
    'blocked_drain',
    'garbage_accumulation',
    'waste_dumping',
    'streetlight_non_functional',
    'streetlight_cable',
    'water_logging',
    'bridge_damage',
    'road_pavement_damage',
    'broken_speedbump',
    'canal_blockage',
    'lake_bund_weak',
    'flood_reporting',
    'disaster_relief',
    'signal_fault',
    'mosquito_breeding',
    'power_outage',
    'electrical_hazard'
  ];
  
  return publicCategories.includes(category.toLowerCase());
}


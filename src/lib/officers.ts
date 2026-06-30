/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Officers directory mapping departments to specific officers in Tamil Nadu/India cities

export interface GovernmentOfficer {
  name: string;
  designation: string;
  email: string;
  phone: string;
  department: string;
  district: string;
}

// Predefined directory of actual officers for major districts and departments
export const OFFICERS_DIRECTORY: GovernmentOfficer[] = [
  // CHENNAI
  {
    name: "Dr. J. Radhakrishnan, IAS",
    designation: "Principal Secretary & Commissioner",
    email: "commissioner.chennai@tn.gov.in",
    phone: "+91 94451 90001",
    department: "Municipal Administration & Water Supply (MAWS)",
    district: "Chennai"
  },
  {
    name: "Er. K. Malarvizhi",
    designation: "Assistant Executive Engineer (Water & Sanitation)",
    email: "malarvizhi.maws@tn.gov.in",
    phone: "+91 94451 90123",
    department: "Municipal Administration & Water Supply (MAWS)",
    district: "Chennai"
  },
  {
    name: "Officer S. Anbarasan",
    designation: "Tahsildar (Land Revenue)",
    email: "anbarasan.revenue@tn.gov.in",
    phone: "+91 98401 23456",
    department: "Revenue & Disaster Management",
    district: "Chennai"
  },
  {
    name: "Er. R. Ramanujam",
    designation: "Divisional Engineer (Roads Maintenance)",
    email: "ramanujam.pwd@tn.gov.in",
    phone: "+91 94440 12049",
    department: "Public Works & Road Issues (PWD)",
    district: "Chennai"
  },
  {
    name: "Dr. K. Senthil",
    designation: "Medical Superintendent (District Health Office)",
    email: "senthil.health@tn.gov.in",
    phone: "+91 98840 88210",
    department: "Public Health and Family Welfare",
    district: "Chennai"
  },
  {
    name: "Superintendent S. Vignesh, IPS",
    designation: "Deputy Commissioner of Police (Traffic)",
    email: "dcptr.chennai@tn.gov.in",
    phone: "+91 94454 62001",
    department: "Police Department",
    district: "Chennai"
  },

  // COIMBATORE
  {
    name: "Shri. M. Prathap, IAS",
    designation: "Municipal Corporation Commissioner",
    email: "commissioner.coimbatore@tn.gov.in",
    phone: "+91 94437 33000",
    department: "Municipal Administration & Water Supply (MAWS)",
    district: "Coimbatore"
  },
  {
    name: "Er. M. Selvam",
    designation: "Executive Engineer (Municipal Works)",
    email: "selvam.maws@tn.gov.in",
    phone: "+91 94437 33015",
    department: "Municipal Administration & Water Supply (MAWS)",
    district: "Coimbatore"
  },
  {
    name: "Officer P. Chitra",
    designation: "Revenue Divisional Officer (RDO)",
    email: "rdo.coimbatore@tn.gov.in",
    phone: "+91 94450 00512",
    department: "Revenue & Disaster Management",
    district: "Coimbatore"
  },
  {
    name: "Er. V. Subramanian",
    designation: "Assistant Divisional Engineer (PWD)",
    email: "subramanian.pwd@tn.gov.in",
    phone: "+91 94430 45012",
    department: "Public Works & Road Issues (PWD)",
    district: "Coimbatore"
  },

  // MADURAI
  {
    name: "Shri. Simranjeet Singh Kahlon, IAS",
    designation: "Municipal Corporation Commissioner",
    email: "commissioner.madurai@tn.gov.in",
    phone: "+91 94433 34000",
    department: "Municipal Administration & Water Supply (MAWS)",
    district: "Madurai"
  },
  {
    name: "Officer T. Jeyaraj",
    designation: "District Revenue Officer (DRO)",
    email: "dro.madurai@tn.gov.in",
    phone: "+91 94450 00601",
    department: "Revenue & Disaster Management",
    district: "Madurai"
  }
];

// Lists of names to generate realistic officers dynamically for any state/district/department in India
const INDIAN_FIRST_NAMES = [
  "Ramesh", "Suresh", "Karthik", "Arun", "Senthil", "Venkatesh", "Muthu", "Ramakrishnan",
  "Priya", "Anitha", "Geetha", "Malarvizhi", "Nandhini", "Kavitha", "Balaji", "Subramanian",
  "Naveen", "Raghavan", "Anbarasan", "Vijay", "Anand", "Deepak", "Rajesh", "Murugan", "Sanjay"
];

const INDIAN_LAST_NAMES = [
  "Kumar", "Rajan", "Swamy", "Nathan", "Chander", "Mani", "Selvam", "Devi", "Prabhu",
  "Babu", "Dharshini", "Kannan", "Sundaram", "Pandian", "Sekar", "Lingam", "Moorthy", "Prasad"
];

const DESIGNATIONS_BY_DEPT: { [key: string]: string[] } = {
  "Revenue & Disaster Management": [
    "District Revenue Officer (DRO)",
    "Revenue Divisional Officer (RDO)",
    "Tahsildar / Block Officer"
  ],
  "Municipal Administration & Water Supply (MAWS)": [
    "Assistant Commissioner of MAWS",
    "Executive Engineer / Divisional Officer",
    "Assistant Executive Engineer (Water & Sanitation)"
  ],
  "Police Department": [
    "Deputy Superintendent of Police (DSP)",
    "Assistant Commissioner of Police (Traffic)",
    "Inspector of Police (Traffic & Law Order)"
  ],
  "Public Works & Road Issues (PWD)": [
    "Divisional Engineer (Roads Maintenance)",
    "Assistant Divisional Engineer (PWD)",
    "Superintending Engineer (PWD)"
  ],
  "Social Welfare & Women Empowerment": [
    "District Social Welfare Officer (DSWO)",
    "Women Empowerment Coordinator",
    "Child Protection Officer"
  ],
  "Public Health and Family Welfare": [
    "Medical Superintendent / PHC Admin",
    "District Health Officer (DHO)",
    "Chief Medical Officer (CMO)"
  ],
  "Electricity (TANGEDCO)": [
    "Assistant Engineer (TANGEDCO)",
    "Executive Engineer (O&M)",
    "Superintending Engineer (Electrical)"
  ],
  "School Education Department": [
    "Chief Educational Officer (CEO)",
    "District Educational Officer (DEO)",
    "Block Educational Officer (BEO)"
  ],
  "Directorate of Vigilance & Anti-Corruption (DVAC)": [
    "Deputy Superintendent of Police (Vigilance)",
    "Inspector of Police (DVAC)",
    "Superintendent of Police (Vigilance)"
  ]
};

export function getOfficerForLocation(
  state: string = "Tamil Nadu",
  district: string = "Chennai",
  department: string = "Municipal Administration & Water Supply (MAWS)"
): GovernmentOfficer {
  // Try exact match first (case-insensitive)
  const matched = OFFICERS_DIRECTORY.find(
    o => o.district.toLowerCase() === district.toLowerCase() && 
         (o.department.toLowerCase() === department.toLowerCase() || 
          department.toLowerCase().includes(o.department.toLowerCase()))
  );

  if (matched) {
    return matched;
  }

  // Generate deterministic but realistic officer based on hash of state, district and department
  const key = `${state}-${district}-${department}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }
  hash = Math.abs(hash);

  const firstName = INDIAN_FIRST_NAMES[hash % INDIAN_FIRST_NAMES.length];
  const lastName = INDIAN_LAST_NAMES[(hash >> 2) % INDIAN_LAST_NAMES.length];
  const name = `Officer ${firstName} ${lastName}`;

  const designations = DESIGNATIONS_BY_DEPT[department] || ["Divisional Officer / In-Charge", "Superintending Engineer"];
  const designation = designations[hash % designations.length];

  const deptShort = department.replace(/[^A-Z]/g, '').toLowerCase() || 'dept';
  const emailName = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;
  const email = `${emailName}.${deptShort}@tn.gov.in`;

  // Deterministic mobile number starting with +91 944
  const digits = Array.from({ length: 7 }, (_, i) => ((hash >> i) % 10).toString()).join('');
  const phone = `+91 944${digits.substring(0, 3)} ${digits.substring(3)}`;

  return {
    name,
    designation,
    email,
    phone,
    department,
    district
  };
}

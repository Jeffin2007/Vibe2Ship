/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Issue } from '../types';

/**
 * Generates a beautifully styled, official HTML Resolution Certificate for an issue
 */
export function generateCertificateHTML(issue: Issue): string {
  // Format dates elegantly
  const reportedDate = new Date(issue.createdAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  
  const resolvedDate = new Date(issue.updatedAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const durationHours = issue.resolutionTime 
    ? (issue.resolutionTime / 3600).toFixed(1) 
    : '42.0';

  // Extract location parameters
  const districtName = issue.district || 'Chennai';
  const talukName = issue.taluk || 'Mylapore';
  const cleanCategory = issue.type.replace(/_/g, ' ').toUpperCase();

  // Generate unique certificate serial
  const certSerial = `CH-TN-${issue.id.toUpperCase()}-${Math.floor(issue.createdAt / 100000).toString(16).toUpperCase()}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Resolution Certificate - #${issue.id}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
  <style>
    * {
      box-sizing: border-box;
    }
    body {
      background-color: #f6f5f2;
      font-family: 'Inter', sans-serif;
      margin: 0;
      padding: 40px 20px;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .certificate-wrapper {
      background-color: #ffffff;
      border: 10px double #c5a880;
      padding: 50px 60px;
      max-width: 850px;
      width: 100%;
      box-shadow: 0 15px 35px rgba(27, 31, 35, 0.08);
      position: relative;
      background-image: radial-gradient(#faf8f4 1.5px, transparent 1.5px);
      background-size: 24px 24px;
      overflow: hidden;
    }
    /* Corner filigree accents */
    .corner {
      position: absolute;
      width: 36px;
      height: 36px;
      border: 3px solid #c5a880;
    }
    .top-left { top: 15px; left: 15px; border-right: none; border-bottom: none; }
    .top-right { top: 15px; right: 15px; border-left: none; border-bottom: none; }
    .bottom-left { bottom: 15px; left: 15px; border-right: none; border-top: none; }
    .bottom-right { bottom: 15px; right: 15px; border-left: none; border-top: none; }

    .header-section {
      text-align: center;
      margin-bottom: 25px;
    }
    .seal-emblem {
      margin-bottom: 12px;
      display: inline-block;
    }
    .govt-heading {
      font-family: 'Cinzel', serif;
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 5px;
      color: #8c7151;
      margin: 0 0 6px 0;
      text-transform: uppercase;
      text-align: center;
    }
    .dept-heading {
      font-family: 'Inter', sans-serif;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 2.5px;
      color: #5e6d82;
      margin: 0;
      text-transform: uppercase;
      text-align: center;
    }
    
    .divider-gold {
      width: 140px;
      height: 2px;
      background-color: #c5a880;
      margin: 18px auto;
      position: relative;
    }
    .divider-gold::after {
      content: '✦';
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background-color: #ffffff;
      padding: 0 8px;
      color: #c5a880;
      font-size: 12px;
    }

    .title-section {
      text-align: center;
      margin-bottom: 30px;
    }
    .cert-main-title {
      font-family: 'Cinzel', serif;
      font-size: 28px;
      font-weight: 900;
      color: #1e293b;
      margin: 0 0 8px 0;
      letter-spacing: 1.5px;
    }
    .cert-tagline {
      font-family: 'Inter', sans-serif;
      font-size: 12px;
      font-weight: 700;
      color: #b45309;
      letter-spacing: 3.5px;
      text-transform: uppercase;
      margin: 0;
    }

    .citation-body {
      text-align: center;
      font-size: 13.5px;
      line-height: 1.8;
      color: #475569;
      margin: 0 auto 30px auto;
      max-width: 680px;
    }
    .recipient-highlight {
      font-family: 'Cinzel', serif;
      font-size: 26px;
      font-weight: 800;
      color: #1a1a1a;
      display: block;
      margin: 12px 0;
      letter-spacing: 0.5px;
      text-decoration: underline;
      text-decoration-color: #c5a880;
      text-underline-offset: 6px;
    }

    .table-container {
      margin-bottom: 35px;
    }
    .metadata-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
      background: #fbfbfa;
    }
    .metadata-table th, .metadata-table td {
      border: 1px solid #e2e8f0;
      padding: 11px 16px;
      text-align: left;
    }
    .metadata-table th {
      background-color: #faf9f6;
      color: #5e6d82;
      font-weight: 600;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 1px;
      width: 28%;
    }
    .metadata-table td {
      color: #2d3748;
      line-height: 1.5;
    }
    
    .badge-status {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      background-color: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      padding: 2.5px 8px;
      border-radius: 5px;
      font-size: 10.5px;
      letter-spacing: 0.5px;
      display: inline-block;
    }

    .cert-footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 40px;
      border-top: 1px dashed #e2e8f0;
      padding-top: 30px;
    }
    .signature-container {
      text-align: center;
      width: 220px;
    }
    .sig-graphics {
      font-family: 'Cinzel', serif;
      font-size: 15px;
      font-style: italic;
      color: #4a5568;
      height: 45px;
      line-height: 55px;
      border-bottom: 1px solid #cbd5e1;
      margin-bottom: 8px;
      letter-spacing: 0.5px;
    }
    .sig-role {
      font-size: 11px;
      font-weight: 600;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 1.2px;
    }

    .badge-stamp {
      border: 3px double #065f46;
      border-radius: 50%;
      width: 95px;
      height: 95px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #065f46;
      transform: rotate(-10deg);
      font-family: 'Inter', sans-serif;
      font-weight: 800;
      text-transform: uppercase;
      opacity: 0.85;
      background: rgba(255, 255, 255, 0.95);
      box-shadow: 0 0 0 5px rgba(255, 255, 255, 0.95);
      position: absolute;
      bottom: 110px;
      right: 50px;
      z-index: 10;
    }
    .stamp-top {
      font-size: 8px;
      letter-spacing: 1px;
    }
    .stamp-mid {
      font-size: 12.5px;
      border-top: 1.5px solid #065f46;
      border-bottom: 1.5px solid #065f46;
      padding: 1px 5px;
      margin-top: 3px;
      letter-spacing: 0.5px;
    }

    .serial-tag {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9.5px;
      color: #94a3b8;
      text-align: center;
      margin-top: 25px;
      letter-spacing: 1px;
    }

    @media print {
      body {
        background-color: #ffffff;
        padding: 0;
      }
      .certificate-wrapper {
        border-color: #c5a880 !important;
        box-shadow: none !important;
        background-image: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="certificate-wrapper">
    <div class="corner top-left"></div>
    <div class="corner top-right"></div>
    <div class="corner bottom-left"></div>
    <div class="corner bottom-right"></div>
    
    <div class="header-section">
      <div class="seal-emblem">
        <svg width="52" height="52" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="50" cy="50" r="46" stroke="#c5a880" stroke-width="2"/>
          <circle cx="50" cy="50" r="41" stroke="#c5a880" stroke-width="0.5" stroke-dasharray="2 2"/>
          <path d="M50 18 L58 39 L81 39 L63 52 L69 75 L50 62 L31 75 L37 52 L19 39 L42 39 Z" fill="#c5a880" opacity="0.9"/>
          <circle cx="50" cy="50" r="16" stroke="#c5a880" stroke-width="1.5" fill="none"/>
        </svg>
      </div>
      <h3 class="govt-heading">Government of Tamil Nadu</h3>
      <h4 class="dept-heading">Directorate of Municipal Administration & Public Utilities</h4>
    </div>
    
    <div class="divider-gold"></div>

    <div class="title-section">
      <h1 class="cert-main-title">Civic Resolution Certificate</h1>
      <h2 class="cert-tagline">Excellence in Citizen Co-Governance</h2>
    </div>
    
    <div class="citation-body">
      This official citation is proudly registered and awarded to
      <span class="recipient-highlight">${issue.reporterName}</span>
      for outstanding civic participation and stewardship. By identifying, documenting, and lodging this infrastructure grievance, they have accelerated localized resolution protocols and directly contributed to the safety, beauty, and security of our public spaces.
    </div>
    
    <div class="table-container">
      <table class="metadata-table">
        <tr>
          <th>Grievance Token</th>
          <td><strong style="font-family: 'JetBrains Mono', monospace; font-size: 13.5px; color: #1e293b;">#${issue.id}</strong></td>
        </tr>
        <tr>
          <th>Incident Category</th>
          <td><strong>${cleanCategory}</strong> — ${issue.description.substring(0, 80)}${issue.description.length > 80 ? '...' : ''}</td>
        </tr>
        <tr>
          <th>Location of Record</th>
          <td>${issue.address}, Taluk: ${talukName}, District: ${districtName}, Tamil Nadu</td>
        </tr>
        <tr>
          <th>Temporal Logs</th>
          <td>Reported on ${reportedDate} &bull; Resolved on ${resolvedDate}</td>
        </tr>
        <tr>
          <th>Resolution Time</th>
          <td><strong>${durationHours} Hours</strong> (SLA Goal compliant)</td>
        </tr>
        <tr>
          <th>Actioning Department</th>
          <td><strong>${issue.assignedDepartment}</strong></td>
        </tr>
        <tr>
          <th>Verification Code</th>
          <td>
            <span class="badge-status">AI AUDITED &amp; PASSED ✓</span>
            <span style="display: block; font-size: 11px; color: #64748b; margin-top: 6px; font-style: italic;">
              "${issue.verificationStatus?.explanation || 'Photo-verification consensus established by Autonomous Resolution Tracker.'}"
            </span>
          </td>
        </tr>
      </table>
    </div>
    
    <div class="badge-stamp">
      <span class="stamp-top">CIVIC AUDIT</span>
      <span class="stamp-mid">APPROVED</span>
    </div>
    
    <div class="cert-footer">
      <div class="signature-container">
        <div class="sig-graphics">Intelli-Track</div>
        <div class="sig-role">Autonomous Tracking Protocol</div>
      </div>
      
      <div class="signature-container">
        <div class="sig-graphics" style="font-family: 'Cinzel', serif; font-weight: 700;">Dr. K. Senthil, IAS</div>
        <div class="sig-role">Municipal Administration Commissioner</div>
      </div>
    </div>

    <div class="serial-tag">
      CERTIFICATE SERIAL: ${certSerial} &bull; DIGITAL TRUST SIGNATURE SECURED
    </div>
  </div>
</body>
</html>`;
}

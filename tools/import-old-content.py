"""One-time import: old-site service content (tools/old-site-services.json) + curated metadata
-> src/data/services.json. After this has run once, edit src/data/services.json directly."""
import json, re, os

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
old = json.load(open(os.path.join(root, 'tools', 'old-site-services.json'), encoding='utf-8'))

# old slug, new slug (None = keep), display name, Marathi name, category, search keywords, one-line summary
META = [
 ("senior-citizen-certificate", None, "Senior Citizen Certificate", "ज्येष्ठ नागरिक प्रमाणपत्र", "cert", "senior old age jyeshtha nagrik 60", "Proof of age for citizens 60+, for travel, medical and scheme concessions."),
 ("caste-certificate-document", None, "Caste Certificate", "जात प्रमाणपत्र", "cert", "caste jaat jati sc st obc sbc nt vjnt", "SC, ST, OBC, SBC, NT and VJNT caste certificates for education, jobs and reservations."),
 ("caste-validity-certificate-", "caste-validity-certificate", "Caste Validity Certificate", "जात वैधता प्रमाणपत्र", "cert", "caste validity vaidhata jaat padtalani", "Verification of your caste certificate, needed for professional admissions and government jobs."),
 ("non-creamy-layer-certificate", None, "Non-Creamy Layer Certificate", "नॉन-क्रिमीलेयर प्रमाणपत्र", "cert", "ncl non creamy layer obc", "For OBC applicants under the income limit, to claim OBC reservation."),
 ("ews-certificate-document", None, "EWS Certificate", "ईडब्ल्यूएस प्रमाणपत्र", "cert", "ews economically weaker section", "Economically Weaker Section certificate for reservation in education and jobs."),
 ("income-certificate-document-education", None, "Income Certificate (Education)", "उत्पन्न प्रमाणपत्र (शैक्षणिक)", "cert", "income utpanna dakhla scholarship college fee", "Family income proof for scholarships, fee concessions and quota admissions."),
 ("income-certificate-document-medical", None, "Income Certificate (Medical)", "उत्पन्न प्रमाणपत्र (वैद्यकीय)", "cert", "income utpanna medical hospital", "Income proof for hospital assistance and government health schemes."),
 ("domicile-certificate-document", None, "Domicile Certificate", "अधिवास प्रमाणपत्र", "cert", "domicile adhivas nationality maharashtra", "Proof that you are a resident of Maharashtra, for admissions and state jobs."),
 ("residence-certificate", None, "Residence Certificate", "रहिवासी प्रमाणपत्र", "cert", "residence rahivasi address proof", "Official proof of your current address for admissions, banks and schemes."),
 ("heirship-certificate", None, "Heirship Certificate", "वारस प्रमाणपत्र", "cert", "heirship legal heir waras", "Legal heir certificate for claiming bank accounts, property and insurance."),
 ("digital-life-certificate", None, "Digital Life Certificate", "डिजिटल हयात प्रमाणपत्र", "cert", "life certificate jeevan pramaan hayat pension", "Jeevan Pramaan for pensioners, done with a fingerprint scan. No pension office visit."),
 ("gumasta-license", None, "Gumasta License (Shop Act)", "गुमास्ता परवाना (शॉप ॲक्ट)", "biz", "gumasta shop act establishment licence", "Shop and Establishment registration for every shop or business in Maharashtra."),
 ("udyam-registration-msme", None, "Udyam Registration (MSME)", "उद्यम नोंदणी (MSME)", "biz", "udyam msme udyog aadhaar small business", "MSME registration for cheaper loans, subsidies and tender benefits."),
 ("mcgm-license-renewal", None, "MCGM License Renewal", "महानगरपालिका परवाना नूतनीकरण", "biz", "mcgm bmc municipal licence renewal trade", "Renew your BMC trade or business licence on time and avoid penalties."),
 ("digital-signature-certificate", None, "Digital Signature Certificate", "डिजिटल स्वाक्षरी प्रमाणपत्र", "biz", "dsc digital signature class 3 dgft", "Class 2, Class 3 and DGFT DSC for GST, income tax and e-tenders."),
 ("gazette-name-change", None, "Gazette Name Change", "गॅझेट नाव बदल", "legal", "gazette name change spelling marriage", "Legally change or correct your name through the Maharashtra Government Gazette."),
 ("marriage-registration", None, "Marriage Registration", "विवाह नोंदणी", "legal", "marriage vivah lagna nondani certificate", "Register your marriage and get the certificate needed for passport, visa and name change."),
 ("notary", None, "Notary", "नोटरी", "legal", "notary affidavit attestation stamp", "Notarised affidavits, declarations and agreements."),
 ("agreement-registration", None, "Agreement Registration", "करारनामा नोंदणी", "legal", "agreement registration karar sale deed", "Register property, business and other agreements so they are legally valid."),
 ("leave-and-license-agreement", None, "Leave and License Agreement", "लिव्ह अँड लायसन्स करार", "legal", "leave license rent agreement bhade karar tenant", "Registered rent agreement for owners and tenants, drafted and registered for you."),
 ("inspector-general-of-registration-igr", None, "IGR Services (Registration & Stamp Duty)", "नोंदणी व मुद्रांक (IGR) सेवा", "legal", "igr inspector general registration stamp duty mutation", "Property registration, stamp duty, mutation and IGR records."),
 ("deemed-conveyance", None, "Deemed Conveyance", "मानीव अभिहस्तांतरण", "legal", "deemed conveyance society land builder", "Transfer land ownership from the builder to your housing society."),
 ("property-card", None, "Property Card", "मालमत्ता पत्रक", "legal", "property card land record ownership", "Get, update or verify the property card for your land or building."),
 ("collector-land-noc-service", None, "Collector Land NOC", "जिल्हाधिकारी जमीन ना-हरकत प्रमाणपत्र", "legal", "collector noc land no objection", "No Objection Certificate from the Collector for property sale or transfer."),
 ("pan-card", None, "PAN Card", "पॅन कार्ड", "id", "pan card new correction income tax", "New PAN card, corrections and reprints."),
 ("passport-application", None, "Passport Application", "पासपोर्ट अर्ज", "id", "passport new renewal tatkal appointment", "New passport, renewal and corrections, including appointment booking."),
 ("rto-services", None, "RTO Services", "आरटीओ सेवा", "id", "rto driving licence learner vehicle rc transfer", "Learner and driving licence, RC transfer, vehicle NOC and other RTO work."),
 ("insurance-service", None, "Insurance Services", "विमा सेवा", "other", "insurance vima life health vehicle", "Life, health, vehicle and travel insurance: new policies and renewals."),
 ("government-scheme-services", None, "Government Scheme Services", "शासकीय योजना सेवा", "other", "government scheme yojana pmay ayushman pension", "Find and apply for central and state schemes like PMAY, Ayushman Bharat and APY."),
]

POPULAR = {"caste-certificate-document", "income-certificate-document-education", "domicile-certificate-document",
           "non-creamy-layer-certificate", "gumasta-license", "leave-and-license-agreement",
           "senior-citizen-certificate", "pan-card", "gazette-name-change", "marriage-registration"}

CASTE_VALIDITY_DOCS = [
 "Caste Certificate (original and copy)",
 "Applicant's School Leaving Certificate",
 "Father's and grandfather's School Leaving Certificate (with caste mentioned)",
 "Birth Certificate of the applicant",
 "Old proof of caste from before the cut-off date for your category (1950 / 1961 / 1967)",
 "Family tree (vanshaval) with relatives' caste documents, if available",
 "Affidavit in the prescribed form",
 "College bonafide certificate (for education purpose)",
 "Aadhaar Card and recent passport size photos",
]


def fix(s):
    s = re.sub(r'(?<=\s)�(?=\s)', '–', s)
    s = s.replace('�', "'").lstrip('?')
    s = s.replace('Aaple Sarkar Seva Kendra', 'Tuljabhavani Enterprises')
    s = re.sub(r'\bAadhar\b', 'Aadhaar', s)
    s = re.sub(r'\s+([,.;:])', r'\1', s)
    return s.strip()


out = []
for old_slug, new_slug, name, mr, cat, kw, summary in META:
    o = old[old_slug]
    secs, docs = [], []
    for s in o['sections']:
        h = fix(s['h'])
        if h.lower().startswith('why choose'):
            continue  # identical marketing block on every page = duplicate content
        items = [fix(x) for x in s['items']]
        if h == 'Required Documents':
            docs = items
            continue
        secs.append({"heading": h.replace('How We Help', 'How we help'), "items": items,
                     "paragraphs": [fix(p) for p in s['p']]})
    if old_slug == 'caste-validity-certificate-':
        docs = CASTE_VALIDITY_DOCS
    out.append({
        "slug": new_slug or old_slug,
        "oldSlug": old_slug if new_slug else None,
        "name": name,
        "nameMr": mr,
        "category": cat,
        "keywords": kw,
        "summary": summary,
        "intro": [fix(p) for p in o['intro'] if fix(p)],
        "documents": docs,
        "documentsNeedReview": old_slug == 'caste-validity-certificate-',
        "sections": secs,
        "fee": None,
        "processingTime": None,
        "popular": old_slug in POPULAR,
    })

json.dump(out, open(os.path.join(root, 'src', 'data', 'services.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=2)
print(len(out), 'services written')

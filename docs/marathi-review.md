# Marathi text for a native speaker to read

Marathi that was reused from Polish (`matoshree-enterprises`, branch polish) is in `src/data/services.mr.json` (all 60 services) and the shared UI strings. The strings below are NEW, written for Sunrise. Each is the `T("English", "मराठी")` pair in `build.mjs` unless a file is named.

## Hero (home)
- Headline "Paperwork, sorted." -> "कागदपत्रांचे काम, फत्ते." (colloquial "done and dusted"; alternative "सोपे")
- Eyebrow "Documents & e-Seva centre" -> "कागदपत्रे व ई-सेवा केंद्र"
- Lede -> "N सरकारी व कायदेशीर सेवा एकाच काउंटरवर. अर्ज दाखल करण्यापूर्वी प्रत्येक कागद आम्ही तपासतो."
- Token card: "Token" -> "टोकन"; "of 60" -> "60 पैकी"; "Get it done" -> "काम करून घ्या"; "Checklist" -> "यादी"
- Hint: "सूर्य फिरवा: स्क्रोल करा, ओढा किंवा एखाद्या किरणावर टॅप करा" / "सूर्य किंवा टोकन सरकवा"
- Stickers: "सेवा", "भाषांमध्ये मदत", "दाखल करण्यापूर्वी तपासणी"
- Buttons: "WhatsApp करा", "कॉल करा"; aria: "चाक थांबवा / चाक सुरू करा", "मागील सेवा", "पुढील सेवा", "निवडलेली सेवा", "आमच्या N सेवा", "N पैकी i" (src/sunrise.js)
- Token fallback lines (src/sunrise.js): "यादी WhatsApp वर", "N कागदपत्रे", "तुमचे काम सांगा, आम्ही यादी पाठवू."
- Phone dial labels: `shortMr` (60) and `labelMr` (10 long ones) in `src/data/services.json`

## Home sections
- Finder: "कोणती सेवा हवी ते नक्की माहीत नाही?", lede, trust bullets ("{since} पासून सेवेत", "दाखल करण्यापूर्वी कागदपत्रांची तपासणी"), "सेवा लिहा, उदा. जात", chips (जात, उत्पन्न, अधिवास, पॅन कार्ड, भाडेकरार, नाव बदल), "काही जुळले नाही. ..."
- Deck: "आम्ही ज्यात मदत करतो ते सर्व", "आमच्या N सेवा-कार्डांमधून सरका. ...", card back "सेवा: X", seal text "तपासले"
- How: "चार पायऱ्या; बहुतेक सेवांसाठी एकच फेरी" and the four steps (title + text each)
- Why: "लोक आमच्याकडे का येतात" and the four features: "आधी कागदपत्रांची तपासणी", "WhatsApp वर अपडेट", "तुमच्या भाषेत मदत", "खर्चाबद्दल स्पष्टता" with their lines
- Visit/FAQ headings: "भेट द्या", "येण्यापूर्वी"; FAQ answers for cost and visit; the other four reuse Polish.

## Other pages
- Services directory lede; About bullets ("खर्चाबद्दल स्पष्टता." etc.) and years sentence ("N वर्षे ... मदत करत आलो आहोत" when `since` is set)
- Service page: "{नाव}: मदत हवी आहे?", "याबद्दल WhatsApp वर विचारा", fact labels "कागदपत्रे / शुल्क / वेळ / ठिकाण", "बदलते", "विचारा"
- Contact form: "10 अंकी मोबाइल क्रमांक", "आम्ही याच क्रमांकावर उत्तर देऊ.", "किंवा कॉल करा"
- Header/footer: "मोठा मजकूर", "मेनू", "भाषा", "मुख्य", "एंटरप्रायझेस", language pill "EN | मराठी"
- Privacy page (Marathi translation note, first paragraph), 404 Marathi line
- WhatsApp pre-fills on /mr: "नमस्कार ..., मला X साठी मदत हवी आहे. कृपया लागणारी कागदपत्रे आणि शुल्क सांगा."; enquiry form message in src/app.js ("नाव:", "मोबाइल:", "संदेश:")
- JS strings in src/app.js: open/closed status, checklist progress, form errors, banner dialog ("बॅनर, पूर्ण आकारात", "बंद करा"), "थांबवा / सुरू करा"

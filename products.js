/*
 * THE PRODUCT LIST
 * ================
 * This is the only file to edit when a product's details change.
 *
 * HOW TO CHANGE SOMETHING
 *   1. Change only the text between the "quotes". Keep the quotes and commas.
 *   2. Update catalogueDate below, so employees can see they have the new list.
 *   3. Save. Tablets that have the catalogue saved fetch the change the next
 *      time they open it with an internet connection.
 *
 * WHAT EACH LINE MEANS
 *   id            Short permanent code, used in the product's link. Never change it.
 *   name          Name shown on screen.
 *   composition   Ingredients and strengths, copied exactly as printed on the artwork.
 *   form          Tablets, syrup and so on, also exactly as printed.
 *                 Both are only used by search. The site never shows them, because
 *                 they are already in the picture.
 *   picture       Name of the picture in the assets folder, without ".jpeg".
 *                 New or changed pictures need tools/convert-images.js first.
 *   aliases       Other spellings people may type in search. Never shown on screen.
 *   specialities  Where the product is listed. Must match a name in "specialities" below.
 *   splitAt       Where the left page ends and the right page begins (0.5 is the
 *                 middle). Double tap then enlarges one page. Leave this line out if
 *                 a heading or banner runs across the middle.
 *   variants      Used when one picture shows several products or forms. Each has its
 *                 own name, composition and form, all only used by search. Leave a
 *                 name out when only the form differs.
 *   notListedFor  (inside a variant) specialities this variant is not meant for.
 *                 A record only: the site does not use it.
 *
 * ANY LINE MAY BE EMPTY ("") OR LEFT OUT. The site then simply does not show it.
 * If something is not printed or not clear, leave it empty. Do not guess.
 */

const catalogueDate = "27 December 2026";

// In the order they appear on the Speciality page.
const specialities = [
    { id: "physician",            name: "Physician",            picture: "Physician" },
    { id: "general-practitioner", name: "General Practitioner", picture: "General Practitioner" },
    { id: "pediatrician",         name: "Pediatrician",         picture: "Pediatrician" },
    { id: "orthopedic",           name: "Orthopedic",           picture: "Orthopedic" },
    { id: "gynaecologist",        name: "Gynaecologist",        picture: "Gynaecologist" },
    { id: "dentist",              name: "Dentist",              picture: "Dentist" }
];

const products = [
    {
        id: "apihope",
        name: "Apihope",
        composition: "Cyproheptadine Hcl. + Tricholine Citrate + Sorbitol",
        form: "Syrup",
        picture: "Apihope",
        aliases: ["Api Hope"],
        specialities: ["Physician", "General Practitioner", "Pediatrician", "Gynaecologist"],
        splitAt: 0.5
    },
    {
        id: "betacef",
        name: "Betacef",
        picture: "Betacef",
        aliases: ["Beta Cef"],
        specialities: ["Physician", "General Practitioner", "Pediatrician", "Orthopedic", "Gynaecologist"],
        splitAt: 0.484,
        variants: [
            { composition: "Cefpodoxime Proxetil 200mg.", form: "TABLETS" },
            { composition: "Cefpodoxime Proxetil 50mg./100mg.", form: "Dry Syrup" }
        ]
    },
    {
        id: "biscal",
        name: "Biscal",
        composition: "Calcium Citrate 1000 mg. + Vit. D3 200 IU + Magnesium 100 mg. + Zinc 4 mg.",
        form: "TABLETS",
        picture: "Biscal",
        aliases: ["Bis Cal", "Vitamin D3"],
        specialities: ["Physician", "General Practitioner", "Pediatrician", "Orthopedic", "Gynaecologist"]
    },
    {
        id: "bispan",
        name: "Bispan",
        picture: "Bispan",
        aliases: ["Bis Pan"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist", "Dentist"],
        splitAt: 0.5,
        variants: [
            { name: "Bispan", composition: "Pantoprazole Sodium 40 mg.", form: "TABLETS" },
            { name: "Bispan-D", composition: "Pantoprazole 40 mg + Domperidone 30 mg.", form: "(SR) CAPSULES" }
        ]
    },
    {
        id: "cefbis-o",
        name: "Cefbis O",
        composition: "Cefixime 200mg + Ofloxacin 200mg",
        form: "TABLETS",
        picture: "Cefbis O",
        aliases: ["Cefbis-O", "Cef Bis O"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist"],
        splitAt: 0.474
    },
    {
        id: "cuffex",
        name: "Cuffex",
        composition: "Dextromethorphan Hbr 10mg., Chlorpheniramine Maleate 2mg., Phenylephrine Hcl 5mg./5ml.",
        form: "SYRUP",
        picture: "Cuffex",
        aliases: ["Cufex", "Coughex"],
        specialities: ["Physician", "General Practitioner", "Pediatrician", "Gynaecologist"],
        splitAt: 0.517
    },
    {
        id: "cuffex-t",
        name: "Cuffex T",
        composition: "Ambroxol 15mg. + Terbutaline 1.25mg + Guaiphenesin 50mg",
        form: "SYRUP",
        picture: "Cuffex T",
        aliases: ["Cuffex-T", "Cufex T", "Coughex T"],
        specialities: ["Physician", "General Practitioner", "Pediatrician", "Gynaecologist"],
        splitAt: 0.5
    },
    {
        id: "emprovit",
        name: "Emprovit",
        composition: "",   // none printed on the artwork
        form: "PROTEIN POWDER",
        picture: "Emprovit",
        aliases: ["Empro Vit", "Improvit"],
        specialities: ["Physician", "General Practitioner", "Pediatrician", "Orthopedic", "Gynaecologist"],
        splitAt: 0.5
    },
    {
        id: "ferich-xt",
        name: "Ferich XT",
        composition: "Ferrous Ascorbate 100 mg. + Folic Acid 1.5 mg. + Zinc 22.5 mg.",
        form: "TABLETS",
        picture: "Ferich XT",
        aliases: ["Ferich-XT", "Ferrich XT"],
        specialities: ["Physician", "General Practitioner", "Gynaecologist"],
        splitAt: 0.5
    },
    {
        id: "gikool",
        name: "GIKool",
        composition: "Aluminium Hydroxide 300 mg. + Magnesium Hydroxide 150 mg. + Simethicone 125 mg. + Oxetacaine 10 mg.",
        form: "Suspension",
        picture: "GIKool",
        aliases: ["GI Kool", "GI Cool"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist", "Dentist"],
        splitAt: 0.513
    },
    {
        id: "inflecheck",
        name: "Inflecheck",
        composition: "Aceclofenac 100 mg. + Paracetamol 325 mg.",
        form: "TABLETS",
        picture: "Inflecheck",
        aliases: ["Infle Chek", "Infle Check"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist", "Dentist"],
        splitAt: 0.5
    },
    {
        id: "inflecheck-sp",
        name: "Inflecheck SP",
        composition: "Aceclofenac 100mg., Paracetamol 325mg. & Serratiopeptidase 15mg.",
        form: "TABLETS",
        picture: "Inflecheck SP",
        aliases: ["InfleChek-SP", "Infle Check SP"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist"],
        splitAt: 0.5
    },
    {
        id: "inflecheck-t",
        name: "Inflecheck T",
        composition: "Aceclofenac 100mg. + Thiocolchicoside 8mg. + Paracetamol 325mg.",
        form: "Tablets",
        picture: "Inflecheck T",
        aliases: ["Infle Check-T", "Infle Chek-T"],
        specialities: ["Physician", "General Practitioner", "Orthopedic"]
    },
    {
        id: "leehope-500",
        name: "Leehope 500",
        composition: "Levofloxacin 500 mg.",
        form: "Tablet",
        picture: "Leehope 500",
        aliases: ["LeeHope-500", "Lee Hope 500", "Lihope 500"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist"],
        splitAt: 0.5
    },
    {
        id: "levohope-m",
        name: "Levohope M",
        picture: "Levohope M",
        aliases: ["LevoHope-M", "Levo Hope M"],
        specialities: ["Physician", "General Practitioner", "Pediatrician", "Gynaecologist"],
        splitAt: 0.5,
        variants: [
            { composition: "Levocetirizine 5 mg. + Montelukast 10 mg.", form: "TABLET" },
            { composition: "Levocetirizine 2 mg. + Montelukast 5 mg. - 60 ml.", form: "SYRUP" }
        ]
    },
    {
        id: "mefebis-ds",
        name: "Mefebis DS",
        composition: "Mefenamic Acid 100mg. + Paracetamol 250mg.",
        form: "ORAL SUSPENSION",
        picture: "Mefebis DS",
        aliases: ["Mefebis-DS", "Mefe Bis DS"],
        specialities: ["Physician", "General Practitioner", "Pediatrician"],
        splitAt: 0.5
    },
    {
        id: "nutrihope",
        name: "Nutrihope",
        picture: "Nutrihope",
        aliases: ["Nutri Hope"],
        specialities: ["Physician", "General Practitioner", "Pediatrician", "Orthopedic", "Gynaecologist"],
        variants: [
            { composition: "Multivitamin, Multiminerals, Antioxidants", form: "TABLETS" },
            { composition: "Multivitamin with Iron,L-lysine & Zinc", form: "SYRUP" }
        ]
    },
    {
        id: "nutrihope-gold",
        name: "Nutrihope Gold",
        composition: "Methylcobalamin 1500mcg, ALA 100mg., Pyridoxine Hcl 3mg., Folic Acid 1.5mg, Vitamin D3 1000IU",
        form: "TABLETS",
        picture: "Nutrihope Gold",
        aliases: ["Nutrihope-Gold", "Nutri Hope Gold", "Alpha Lipoic Acid"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist"]
    },
    {
        id: "pericalm",
        name: "Pericalm",
        composition: "Paroxetine Hcl. Controlled Release Tablet 12.5mg.",
        form: "Controlled Release Tablet",   // already part of the line above, so it is not shown twice
        picture: "Pericalm",
        aliases: ["Peri Calm"],
        specialities: ["Physician", "General Practitioner", "Orthopedic"]
    },
    {
        id: "picosulf-syrup",
        name: "Picosulf Syrup",
        composition: "Milk of Magnesia 3.75 ml., Sodium Picosulfate 3.33 mg. & Liquid Paraffin 1.25 ml.",
        form: "Laxative Syrup",
        picture: "Picosulf Syrup",
        aliases: ["Pico Sulf", "Sodium Picosulphate"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist"]
    },
    {
        id: "pirobis",
        name: "Pirobis",
        composition: "Piroxicam 20mg",
        form: "Sublingual Tablets",
        picture: "Pirobis",
        aliases: ["Piro Bis"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Dentist"]
    },
    {
        id: "rabihope",
        name: "Rabihope",
        picture: "Rabihope 20",
        aliases: ["Rabi Hope"],
        specialities: ["Physician", "General Practitioner", "Orthopedic", "Gynaecologist", "Dentist"],
        variants: [
            { name: "Rabihope 20", composition: "Rabeprazole 20 mg.", form: "Tablets" },
            { name: "Rabihope DSR", composition: "Rabeprazole Sodium 20 mg. + Domperidone 30 mg.", form: "SR CAPSULES" },
            // Rabihope L was never on the Dentist list. The shared page still shows it.
            { name: "Rabihope L", composition: "Rabeprazole Sodium 20 mg. + Levosulpiride 75 mg.", form: "SR CAPSULES", notListedFor: ["Dentist"] }
        ]
    },
    {
        id: "relaxfull",
        name: "Relaxfull",
        composition: "FLUPENTIXOL 0.5 MG. + MELITRACEN 10 MG.",
        form: "TABLETS",
        picture: "Relaxfull",
        aliases: ["Relaxful", "Relax Full"],
        specialities: ["Physician", "General Practitioner", "Orthopedic"],
        splitAt: 0.47
    },
    {
        id: "telmihope",
        name: "Telmihope",
        picture: "Telmihope 40",
        aliases: ["Telmi Hope"],
        specialities: ["Physician", "General Practitioner"],
        splitAt: 0.5,
        variants: [
            { name: "Telmihope 40", composition: "Telmisartan 40 mg.", form: "TABLET" },
            { name: "Telmihope AM", composition: "Telmisartan 40 mg. + Amlodipine Besylate 5 mg.", form: "TABLET" },
            { name: "Telmihope H", composition: "Telmisartan 40 mg. + Hydrochlorothiazide 12.5 mg.", form: "TABLET" }
        ]
    },
    {
        id: "vertihope",
        name: "Vertihope",
        composition: "Betahistine Dihydrochloride Controlled Release Tablets - 16 mg. & 24 mg.",
        form: "Tablets",
        picture: "Vertihope",
        aliases: ["Verti Hope"],
        specialities: ["Physician", "General Practitioner"]
    }
];

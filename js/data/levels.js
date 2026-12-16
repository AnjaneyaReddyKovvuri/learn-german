// Learning levels (Stufen) and kid-friendly theme worlds (Themenwelten) for the nouns.
//
// Levels – every noun belongs to exactly one level:
//   k12  Klasse 1–2: the concrete, picturable words of the Grundschule list (all of it except K34 below).
//   k34  Klasse 3–4: the rest of the Grundschule list – longer, more abstract words – plus hand-picked
//        nouns from the themed lists (k34 and k34more below; matched by noun, so every article counts).
//   k56  Klasse 5–6: themed nouns outside the Grundschule list among the 5,000 most frequent words.
//   plus Weiterführend: every other noun (rarer themed nouns and the extended vocabulary).
//
// Themes – each of the 33 themed categories belongs to one theme world; a noun is in every theme
// of the categories it appears in. Small theme packs per level (10–40 words) are easier to learn.
window.NOUN_LEVELS = {
  levels: [
    { id: "k12", icon: "🌱", de: "Klasse 1–2", en: "Grade 1–2",
      hint: "Erste Wörter: Dinge, die man sehen, anfassen und malen kann – Familie, Körper, Essen, Tiere, Schule.",
      hintEn: "First words: things you can see, touch and draw – family, body, food, animals, school." },
    { id: "k34", icon: "🌿", de: "Klasse 3–4", en: "Grade 3–4",
      hint: "Grundwortschatz Klasse 3–4: längere Wörter, Gefühle und Ideen (die Angst, die Frage, die Zeit) und neue Themen wie Stadt, Natur und Berufe.",
      hintEn: "Core words for grade 3–4: longer words, feelings and ideas, and new topics like town, nature and jobs." },
    { id: "k56", icon: "🌳", de: "Klasse 5–6", en: "Grade 5–6",
      hint: "Häufige Wörter für die weiterführende Schule: Welt, Technik, Arbeit und Wissen.",
      hintEn: "Frequent words for secondary school: world, technology, work and knowledge." },
    { id: "plus", icon: "🚀", de: "Weiterführend", en: "Advanced",
      hint: "Alle weiteren Wörter – seltener und schwieriger.",
      hintEn: "All other words – rarer and harder." },
  ],
  // Rank limit (js/data/ranks.js) for k56.
  k56MaxRank: 5000,

  // Grundschule nouns for Klasse 3–4 (by noun, without article). Everything else in the list is Klasse 1–2.
  k34: `
    Angst Anfang Antwort Arbeit Ast Aufgabe Bach Badewanne Bahnhof Bank Bart Bau Beispiel Besuch
    Blitz Blut Boden Bohne Brief Briefkasten Brücke Brunnen Cousin Cousine Dame Daumen Decke Ding
    Donner Dorf Dusche Ecke Eichhörnchen Eimer Ende Erde Fehler Feld Fieber Fledermaus Flöte Flügel
    Flughafen Fluss Frage Frucht Füller Gast Geschichte Gewitter Glück Großmutter Großvater Gruppe
    Hausaufgabe Haut Hochzeit Hof Höhle Hotel Insel Jäger Kalender Kamm Kasse Keller Kissen Kiste
    Kleidung Knopf Koffer Korb Körper Krankenhaus Kirche Kugel Kühlschrank Leben Lineal Luft
    Marmelade Medizin Minute Monat Mücke Mühle Müll Museum Nachbar Nadel Nummer Ofen Pflanze Platz
    Post Rätsel Reh Reise Ring Salz Sandale Satz Schlüssel Schwan Seife Seil Seite Sessel Spiegel
    Storch Strand Strumpf Stunde Sturm Tanne Toilette Topf Torte Traum Treppe Trommel Tulpe Turm
    Unterricht Urlaub Vase Wagen Wand Weg Welt Wochenende Wohnung Wolle Wörterbuch Wunsch Zaun Zeit
    Zeitung Zelt Zettel Zucker Zwiebel
  `,
  // More nouns for Klasse 3–4 from the themed lists: frequent or typical words of a child’s world.
  k34more: `
    Mensch Liebe Hilfe Spaß Person Ruhe Stimme Gefühl Regel Foto Raum Schatz Karte Gebäude Reis Sekunde
    König Königin Mannschaft Richtung Unfall Meter Tor Party Höhe Spieler Witz Überraschung Geheimnis
    Zeichen Hälfte Schmerz Streit Rennen Lüge Kamera Freude Mitte Adresse Natur Start Vorsicht Kunst
    Trainer Frieden Rechnung Gold Silber Held Kreis Linie Kilometer Zentimeter Millimeter Liter Gramm
    Kilogramm Kilo Restaurant Krankheit Loch Bühne Motor Konzert Theater Schlaf Mut Temperatur Rauch
    Abendessen Mittagessen Figur Verkehr Parkplatz Engel Monster Sieger Schatten Westen Osten Norden
    Süden Übung Eingang Ausgang Einladung Radio Schild Schulter Pilot Mauer Schwert Tanz Dieb Kapitän
    Feier Freundschaft Gewicht Schwanz Rathaus Bibliothek Abenteuer Hafen Wunde Paket Welle Knochen
    Landschaft Hütte Kette Ratte Tunnel Wut Sprung Mitternacht Stadion Maske Schlafzimmer Wohnzimmer
    Badezimmer Reifen Motorrad Ausflug Getränk Musiker Gedicht Fischer Hemd Zunge Pech Zeitschrift Note
    Hubschrauber Autobahn Werkstatt Fabrik Umzug Küste Burg Umwelt Hitze Kälte Wärme Wüste Baustelle
    Garage Blüte Schrift Wurzel Tal Zeichnung Schreibtisch Freizeit Grundschule Laden Atem Fantasie
    Feuerwehrmann Belohnung Roboter Krankenwagen Glocke Zeile Träne Münze Gipfel Hobby Gepäck Spaziergang
    Herd Aufzug Batterie Nebel Zauber Tagebuch Verkäufer Verkäuferin Handtuch Weihnachtsmann Feiertag
    Hügel Schmuck Faden Pfeil T-Shirt Feder Helm Gitarre Vorname Mahlzeit Medaille Tankstelle Lastwagen
    Tropfen Wäsche Sänger Sängerin Jahreszeit Apotheke Stall Dose Brett Leine Tierarzt Tierärztin Abfall
    Felsen Enkel Enkelin Adler Wanderung Ozean Feuerwerk Haustier Erdbeben Zahnarzt Zahnärztin Zeugnis
    Maler Kreuzung Samen Fell Tüte Futter Pokal Regal Kamin Jeans Dschungel Heizung Kellner Kater
    Sonnenuntergang Teich Herde Mathematik Vulkan Würfel Schach Frost Langeweile Karneval Erzählung
    Straßenbahn Fußgänger Postkarte Käfer Teig Schüssel Becher Haltestelle Torwart Picknick Hirsch
    Waschmaschine Uhrzeit Kraft Markt Hoffnung Hamster Papagei Meerschweinchen Marienkäfer Wal Hai Krake
    Kuscheltier Pausenhof Klassenzimmer Mäppchen Federmäppchen Kleber Schwamm Kreide Sportunterricht
    Sonnenbrille Badehose Badeanzug Schwimmbad Rutsche Schaukel Sandkasten Trampolin Fahrradhelm
    Feuerwehrauto Bagger Traktor Kran Erdkugel Globus Lexikon Comic Taschenlampe Wecker Schlafanzug
    Gummistiefel Regenjacke Muschel Ufer Quelle Planet Astronaut Sonnensystem Kompass Landkarte Gespenst
    Zauberer Fee Einhorn Schatzkarte Pirat Kürbis Osterhase Adventskranz Kostüm Hausmeister Rektor
    Sekretärin Mitschüler Erzieher Erzieherin Pfanne Besen Waage
  `,

  themes: [
    { id: "ich", icon: "👨‍👩‍👧", de: "Ich & meine Familie", en: "Me & my family", cats: ["Menschen & Familie", "Gefühle & Eigenschaften"] },
    { id: "koerper", icon: "🧍", de: "Körper & Kleidung", en: "Body & clothes", cats: ["Körper & Gesundheit", "Kleidung & Accessoires"] },
    { id: "essen", icon: "🍎", de: "Essen & Trinken", en: "Food & drink", cats: ["Obst & Gemüse", "Essen & Trinken"] },
    { id: "zuhause", icon: "🏠", de: "Zuhause", en: "At home", cats: ["Haus & Wohnen", "Küche & Haushalt"] },
    { id: "schule", icon: "🏫", de: "Schule & Sprache", en: "School & language", cats: ["Schule & Lernen", "Sprache & Kommunikation"] },
    { id: "spielen", icon: "⚽", de: "Spielen & Freizeit", en: "Play & free time", cats: ["Spielzeug & Spiele", "Freizeit & Hobbys", "Sport", "Musik & Kunst"] },
    { id: "tiere", icon: "🐾", de: "Tiere", en: "Animals", cats: ["Tiere"] },
    { id: "natur", icon: "🌳", de: "Natur & Wetter", en: "Nature & weather", cats: ["Natur & Landschaft", "Wetter & Jahreszeiten", "Pflanzen & Blumen"] },
    { id: "zeit", icon: "📅", de: "Zeit, Feste & Zahlen", en: "Time, holidays & numbers", cats: ["Zeit & Kalender", "Feste & Feiern", "Farben, Formen & Zahlen"] },
    { id: "stadt", icon: "🚗", de: "Stadt & unterwegs", en: "Town & travel", cats: ["Stadt & Gebäude", "Verkehr & Fahrzeuge", "Reisen & Urlaub", "Geld & Einkaufen"] },
    { id: "berufe", icon: "👩‍🔧", de: "Berufe & Werkzeug", en: "Jobs & tools", cats: ["Berufe", "Arbeit & Büro", "Werkzeuge & Materialien"] },
    { id: "fantasie", icon: "🐉", de: "Märchen & Fantasie", en: "Fairy tales & fantasy", cats: ["Märchen & Fantasie"] },
    { id: "welt", icon: "🌍", de: "Welt & Wissen", en: "World & science", cats: ["Technik & Medien", "Welt & Gesellschaft", "Wissenschaft & Weltraum"] },
    { id: "allerlei", icon: "💡", de: "Allerlei", en: "Everyday words", cats: ["Alltag & Allgemein", "Erweiterter Wortschatz"] },
  ],
};

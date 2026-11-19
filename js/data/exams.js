// Question bank for the "Probe · Test" tab (German tests for Klasse 3 and 4).
// Most tasks are also generated from the app's own word lists (nouns, plurals, verbs, syllables),
// so every test is different. The blocks below hold the hand-written parts.
// A number at the end of a line ("|3" / "|4") = from which class on the line is used.
window.EXAM_DATA = {

// Verbs for the conjugation and tense tasks: infinitive | what follows the verb in a sentence | class.
// Forms come from js/data/verbs.js. Only verbs that are not separable or reflexive.
verbs: `
spielen|Fußball|3
lernen|für die Schule|3
machen|die Hausaufgaben|3
kaufen|ein Eis|3
malen|ein Bild|3
tanzen|im Wohnzimmer|3
hören|Musik|3
sagen|nichts|3
fragen|die Lehrerin|3
wohnen|in Berlin|3
lachen|laut|3
kochen|Nudeln|3
holen|die Zeitung|3
zeigen|den Weg|3
suchen|den Schlüssel|3
bauen|eine Sandburg|3
schenken|der Lehrerin Blumen|3
packen|den Koffer|3
weinen|leise|3
legen|das Buch auf den Tisch|3
zählen|bis hundert|3
rechnen|eine Aufgabe|3
arbeiten|im Garten|3
warten|auf den Bus|3
baden|in der Wanne|3
turnen|in der Halle|3
putzen|die Zähne|3
basteln|einen Drachen|4
sammeln|Steine|4
antworten|schnell|4
öffnen|das Fenster|4
reden|mit dem Nachbarn|4
träumen|von den Ferien|4
schicken|eine Karte|4
rufen|den Hund|3
gehen|in die Schule|3
kommen|nach Hause|3
laufen|zum Spielplatz|3
fahren|mit dem Fahrrad|3
essen|einen Apfel|3
trinken|Milch|3
schlafen|lange|3
lesen|ein Buch|3
sehen|einen Film|3
sprechen|Deutsch|3
nehmen|den Stift|3
geben|dem Hund einen Knochen|3
helfen|dem Nachbarn|3
schreiben|einen Brief|3
singen|ein Lied|3
springen|ins Wasser|3
schwimmen|im See|3
finden|eine Münze|3
fliegen|nach Spanien|3
tragen|die Tasche|3
waschen|die Hände|3
fangen|den Ball|3
werfen|den Ball|3
sitzen|auf dem Stuhl|3
liegen|im Bett|3
stehen|an der Tür|3
treffen|einen Freund|4
vergessen|die Mütze|4
denken|an die Ferien|4
bringen|die Post|4
wissen|die Antwort|4
backen|einen Kuchen|4
gewinnen|das Spiel|4
verlieren|den Handschuh|4
schneiden|das Brot|4
halten|die Leine|4
bleiben|zu Hause|4
reiten|auf dem Pony|4
rennen|über die Wiese|4
riechen|an der Blume|4
gießen|die Blumen|4
pfeifen|ein Lied|4
ziehen|den Schlitten|4
schließen|die Tür|4
haben|Hunger|3
sein|müde|3
`,

// Corrections to verbs.js for school use: field = value.
verbFix: { turnen: { aux: "haben" }, backen: { prat: "backte" }, stehen: { aux: "haben" }, reiten: { aux: "sein" } },

// Adjectives with comparison: Grundstufe | Vergleichsstufe | Höchststufe | class.
adjectives: `
groß|größer|am größten|3
klein|kleiner|am kleinsten|3
lang|länger|am längsten|3
kurz|kürzer|am kürzesten|3
alt|älter|am ältesten|3
jung|jünger|am jüngsten|3
schnell|schneller|am schnellsten|3
langsam|langsamer|am langsamsten|3
laut|lauter|am lautesten|3
leise|leiser|am leisesten|3
warm|wärmer|am wärmsten|3
kalt|kälter|am kältesten|3
dick|dicker|am dicksten|3
dünn|dünner|am dünnsten|3
stark|stärker|am stärksten|3
schön|schöner|am schönsten|3
hell|heller|am hellsten|3
klug|klüger|am klügsten|3
arm|ärmer|am ärmsten|3
reich|reicher|am reichsten|3
gut|besser|am besten|3
viel|mehr|am meisten|3
gern|lieber|am liebsten|3
hoch|höher|am höchsten|3
nah|näher|am nächsten|4
süß|süßer|am süßesten|3
schwer|schwerer|am schwersten|3
leicht|leichter|am leichtesten|3
weich|weicher|am weichsten|3
hart|härter|am härtesten|3
nett|netter|am nettesten|3
neu|neuer|am neuesten|3
lustig|lustiger|am lustigsten|3
müde|müder|am müdesten|3
nass|nasser|am nassesten|4
heiß|heißer|am heißesten|4
dunkel|dunkler|am dunkelsten|4
teuer|teurer|am teuersten|4
sauer|saurer|am sauersten|4
tief|tiefer|am tiefsten|4
weit|weiter|am weitesten|4
schwach|schwächer|am schwächsten|4
dumm|dümmer|am dümmsten|4
breit|breiter|am breitesten|4
früh|früher|am frühesten|4
spät|später|am spätesten|4
mutig|mutiger|am mutigsten|4
fleißig|fleißiger|am fleißigsten|4
frisch|frischer|am frischesten|4
bunt|bunter|am buntesten|4
scharf|schärfer|am schärfsten|4
wild|wilder|am wildesten|4
`,

// Comparison sentences: K = comparative ("… als …"), S = superlative ("am …sten"). "_" is the gap.
compare: `
K|Ein Elefant ist _ als eine Maus.|groß
K|Eine Maus ist _ als ein Pferd.|klein
K|Eine Schnecke ist _ als ein Hase.|langsam
K|Ein Gepard ist _ als ein Hund.|schnell
K|Im Sommer ist es _ als im Winter.|warm
K|Im Winter ist es _ als im Herbst.|kalt
K|Opa ist _ als Papa.|alt
K|Meine Schwester ist _ als ich.|jung
K|Ein Stein ist _ als eine Feder.|schwer
K|Eine Feder ist _ als ein Stein.|leicht
K|Der Turm ist _ als das Haus.|hoch
K|Ein Löwe ist _ als eine Katze.|stark
K|Schokolade schmeckt mir _ als Spinat.|gut
K|Ich spiele _ Fußball als Tennis.|gern
K|Lea hat _ Murmeln als Ben.|viel
K|Der Fluss ist _ als der Bach.|lang
K|Eine Trompete ist _ als eine Flöte.|laut
K|Ein Kissen ist _ als ein Brett.|weich
K|Der Tag ist im Sommer _ als im Winter.|lang
K|Die Nacht ist im Winter _ als im Sommer.|lang
K|Der Mond ist _ als die Sonne.|klein
K|Mein Bruder ist _ als mein Vater.|klein
K|Ein Pullover ist _ als ein T-Shirt.|dick
K|Honig ist _ als Zitronensaft.|süß
K|Mein Fahrrad ist _ als dein Roller.|neu
K|Der Weg zur Schule ist _ als der Weg zum Bäcker.|kurz
K|Das Meer ist _ als der See.|tief
K|Eine Zitrone ist _ als eine Banane.|sauer
K|Ein Auto ist _ als ein Fahrrad.|teuer
K|Ein Brett ist _ als ein Kissen.|hart
K|Die Großstadt ist _ als das Dorf.|laut
K|Der Bus kommt heute _ als gestern.|spät
K|Heute bin ich _ aufgestanden als du.|früh
K|In der Höhle ist es _ als draußen.|dunkel
K|Ein Messer ist _ als ein Löffel.|scharf
K|Eine Ameise ist _ als ein Käfer.|klein
K|Die Giraffe ist _ als das Zebra.|groß
K|Nach dem Sport bin ich _ als vorher.|müde
K|Das Bad ist _ als die Dusche.|warm
K|Mein Hund ist _ als dein Hund.|lustig
S|Der Gepard läuft von allen Tieren _.|schnell
S|Im Sommer ist es _.|warm
S|Im Winter ist es _.|kalt
S|Opa ist in unserer Familie _.|alt
S|Das Baby ist in unserer Familie _.|jung
S|Der Blauwal ist _.|groß
S|Von allen Tieren ist die Ameise _.|klein
S|Eis esse ich _.|gern
S|Mia singt in unserer Klasse _.|schön
S|Ben kann von allen Kindern _ springen.|hoch
S|Pizza schmeckt mir _.|gut
S|Die Schnecke ist im Wettrennen _.|langsam
S|Der Löwe brüllt _.|laut
S|In der Bibliothek ist es _.|leise
S|Der Fernseher war im Laden _.|teuer
S|Im Dezember sind die Tage _.|kurz
S|Im Juni sind die Tage _.|lang
S|Die Zitrone ist von allen Früchten _.|sauer
S|Tim wohnt von uns allen _ an der Schule.|nah
S|Der Elefant ist von allen Tieren im Zoo _.|schwer
S|Um Mitternacht ist es _.|dunkel
S|Paul ist in unserer Klasse _.|mutig
S|Der Mount Everest ist _.|hoch
`,

// Opposites: word | opposite(s), separated by commas. Used as multiple choice.
opposites: `
groß|klein
klein|groß
alt|jung,neu
jung|alt
neu|alt
lang|kurz
kurz|lang
schnell|langsam
langsam|schnell
laut|leise
leise|laut
warm|kalt
heiß|kalt
kalt|warm,heiß
hell|dunkel
dunkel|hell
dick|dünn
dünn|dick
stark|schwach
schwach|stark
schwer|leicht
leicht|schwer
hart|weich
weich|hart
nass|trocken
trocken|nass
voll|leer
leer|voll
arm|reich
reich|arm
früh|spät
spät|früh
oben|unten
unten|oben
hoch|tief,niedrig
tief|hoch,flach
sauber|schmutzig
schmutzig|sauber
fröhlich|traurig
traurig|fröhlich,froh
lustig|ernst,traurig
mutig|ängstlich
fleißig|faul
faul|fleißig
gut|schlecht,böse
schlecht|gut
süß|sauer,bitter
sauer|süß
teuer|billig
billig|teuer
offen|geschlossen,zu
breit|schmal
schmal|breit
nah|fern,weit
weit|nah
innen|außen
vorne|hinten
hinten|vorne
richtig|falsch
falsch|richtig
gesund|krank
krank|gesund
wach|müde
müde|wach
hungrig|satt
satt|hungrig
viel|wenig
wenig|viel
immer|nie
links|rechts
rechts|links
Tag|Nacht
Sommer|Winter
Anfang|Ende
Freund|Feind
Frage|Antwort
kommen|gehen
öffnen|schließen
lachen|weinen
geben|nehmen
kaufen|verkaufen
gewinnen|verlieren
finden|verlieren,suchen
fragen|antworten
schlafen|wachen
anfangen|aufhören
`,

// Compound nouns: first part | second part | compound (the article of the compound = article of the last part).
compounds: `
der Schnee|der Mann|der Schneemann|3
das Haus|die Tür|die Haustür|3
die Hand|der Schuh|der Handschuh|3
der Apfel|der Baum|der Apfelbaum|3
die Schule|die Tasche|die Schultasche|3
der Ball|das Spiel|das Ballspiel|3
die Sonne|die Blume|die Sonnenblume|3
das Wasser|die Flasche|die Wasserflasche|3
der Geburtstag|der Kuchen|der Geburtstagskuchen|4
das Kind|der Garten|der Kindergarten|3
der Zahn|die Bürste|die Zahnbürste|3
das Buch|der Laden|der Buchladen|3
der Fuß|der Ball|der Fußball|3
die Tür|die Klingel|die Türklingel|4
das Fenster|die Bank|die Fensterbank|4
die Katze|das Futter|das Katzenfutter|3
der Hund|die Hütte|die Hundehütte|3
das Auto|der Reifen|der Autoreifen|3
der Regen|der Schirm|der Regenschirm|3
die Nacht|das Hemd|das Nachthemd|3
das Bett|die Decke|die Bettdecke|3
der Tisch|die Lampe|die Tischlampe|3
der Winter|die Jacke|die Winterjacke|3
der Sommer|die Ferien|die Sommerferien|3
die Milch|der Zahn|der Milchzahn|4
der Vogel|das Nest|das Vogelnest|3
das Feuer|die Wehr|die Feuerwehr|3
die Feuerwehr|das Auto|das Feuerwehrauto|4
die Post|die Karte|die Postkarte|3
das Brot|die Dose|die Brotdose|3
der Kopf|das Kissen|das Kopfkissen|3
das Spiel|der Platz|der Spielplatz|3
das Zimmer|die Pflanze|die Zimmerpflanze|4
die Erdbeere|die Marmelade|die Erdbeermarmelade|4
der Bauer|der Hof|der Bauernhof|4
die Kirsche|der Kern|der Kirschkern|4
das Pferd|der Stall|der Pferdestall|3
die Maus|das Loch|das Mauseloch|4
die Hose|die Tasche|die Hosentasche|3
der Mond|das Licht|das Mondlicht|4
der Stern|der Himmel|der Sternenhimmel|4
das Glas|die Kugel|die Glaskugel|4
die Blume|der Topf|der Blumentopf|3
der Garten|der Zaun|der Gartenzaun|4
die Straße|die Bahn|die Straßenbahn|4
das Eis|die Bahn|die Eisbahn|4
die Luft|der Ballon|der Luftballon|3
der Schlaf|der Anzug|der Schlafanzug|3
das Haus|das Tier|das Haustier|3
die Hand|die Tasche|die Handtasche|3
die Kirsche|der Baum|der Kirschbaum|3
das Obst|der Salat|der Obstsalat|3
die Kartoffel|der Brei|der Kartoffelbrei|4
der Wald|der Weg|der Waldweg|3
das Meer|der Strand|der Meeresstrand|4
`,

// Sentences without their end mark: the last character is the mark (. ? !).
punct: `
Wie heißt du?
Wo wohnst du?
Wann kommst du nach Hause?
Hast du einen Hund?
Kannst du schwimmen?
Was machst du am Wochenende?
Warum weint das Baby?
Wer hat meinen Stift?
Magst du Schokolade?
Gehst du morgen in die Schule?
Wie spät ist es?
Darf ich mitspielen?
Welche Farbe hat dein Fahrrad?
Woher kommst du?
Ist das dein Ball?
Hilfst du mir bitte?
Wie alt ist deine Schwester?
Was gibt es heute zum Essen?
Ich gehe heute zu Oma.
Der Hund schläft im Körbchen.
Wir spielen im Garten.
Mama kocht Nudeln.
Die Sonne scheint.
Im Winter fällt Schnee.
Mein Bruder ist acht Jahre alt.
Die Katze trinkt Milch.
Am Montag haben wir Sport.
Lea liest ein spannendes Buch.
Der Bus kommt um acht Uhr.
Wir fahren in den Ferien ans Meer.
Opa erzählt eine Geschichte.
Die Vögel singen im Baum.
Das Brot ist frisch.
Heute ist mein Geburtstag.
Pass auf!
Komm schnell her!
Hilfe!
Hör auf damit!
Sei bitte leise!
Gib mir den Ball!
Mach die Tür zu!
Lauf schneller!
Vorsicht, das ist heiß!
Was für ein schöner Tag!
Juhu, wir haben Ferien!
Wasch dir die Hände!
Räum dein Zimmer auf!
Bleib stehen!
Toll gemacht!
Halt, warte auf mich!
Schau mal, ein Regenbogen!
Herzlichen Glückwunsch!
`,

// Subject [ ] and predicate { } (Klasse 4, Satzglieder).
parts: `
[Der Hund] {bellt} laut.
[Die Kinder] {spielen} im Garten.
[Mama] {kocht} heute Suppe.
[Der kleine Vogel] {singt} ein Lied.
Im Sommer {schwimmen} [wir] im See.
[Mein Bruder] {liest} gern Comics.
Morgen {fahren} [Oma und Opa] nach Berlin.
[Die Lehrerin] {schreibt} an die Tafel.
[Der Bäcker] {backt} frische Brötchen.
Heute {regnet} [es] den ganzen Tag.
[Ich] {trinke} am Morgen Kakao.
[Die Katze] {fängt} eine Maus.
Nach der Schule {macht} [Lena] ihre Hausaufgaben.
[Das Baby] {schläft} im Kinderwagen.
[Der Bauer] {füttert} die Kühe.
Gestern {besuchte} [unsere Klasse] den Zoo.
[Die Sonne] {scheint} hell.
[Mein Freund Tim] {wohnt} neben mir.
Am Abend {putzt} [Ben] seine Zähne.
[Die Feuerwehr] {löscht} das Feuer.
[Viele Blätter] {fallen} im Herbst von den Bäumen.
[Der Zug] {kommt} pünktlich an.
Jeden Morgen {bringt} [der Briefträger] die Post.
[Du] {malst} ein schönes Bild.
[Ihr] {singt} ein Lied.
[Das Pferd] {galoppiert} über die Wiese.
Im Wald {wohnen} [viele Tiere].
[Meine Tante] {schenkt} mir ein Buch.
[Der Wind] {weht} kräftig.
Am Wochenende {besuchen} [wir] unsere Großeltern.
[Die Schüler] {rechnen} im Heft.
[Opa] {erzählte} eine spannende Geschichte.
[Der Clown] {macht} lustige Späße.
Plötzlich {klingelte} [das Telefon].
[Die Ente] {schwimmt} auf dem Teich.
[Der Junge mit der roten Mütze] {lacht}.
Auf dem Dach {sitzt} [eine Taube].
[Wir] {gehen} heute ins Kino.
[Die Blumen] {blühen} im Frühling.
[Papa] {repariert} das Fahrrad.
`,

// Dictation sentences (also used for "Großschreibung").
dictation3: `
Der Hund spielt mit dem Ball.
Die Katze schläft auf dem Sofa.
Mama kauft Brot und Milch.
Wir gehen heute in den Zoo.
Im Garten steht ein großer Baum.
Lena hat einen roten Pullover.
Das Kind isst einen Apfel.
Opa liest jeden Morgen die Zeitung.
Die Sonne scheint und der Himmel ist blau.
Am Montag haben wir Sport.
Mein Bruder fährt mit dem Fahrrad.
Die Vögel singen im Wald.
Ich trinke gern Kakao.
Tim malt ein Bild für seine Oma.
Im Winter fällt viel Schnee.
Wir bauen einen Schneemann.
Der Bäcker backt frische Brötchen.
Die Kinder spielen auf dem Spielplatz.
Papa kocht heute Nudeln mit Soße.
Die Biene fliegt von Blume zu Blume.
Meine Schwester hat lange Haare.
Der Lehrer schreibt an die Tafel.
Ich packe meine Schultasche.
Im Sommer schwimmen wir im See.
Der Fisch schwimmt im Wasser.
Die Maus läuft schnell weg.
Wir essen am Abend zusammen.
Das Pferd steht im Stall.
Morgen besuchen wir unsere Tante.
Der Igel sucht im Laub nach Futter.
Lisa spielt gern mit ihrer Puppe.
Die Uhr hängt an der Wand.
Ich ziehe meine Jacke an.
Der Zug fährt in den Bahnhof.
Die Blätter fallen im Herbst.
Unsere Klasse macht einen Ausflug.
Der Mond scheint in der Nacht.
Ich wasche mir die Hände.
Die Ente schwimmt auf dem Teich.
Mein Freund heißt Paul.
Der Clown hat eine rote Nase.
Wir singen ein lustiges Lied.
Die Milch steht im Kühlschrank.
Oma strickt einen warmen Schal.
Der Bauer fährt mit dem Traktor.
Die Kuh frisst Gras auf der Wiese.
Ich lese ein spannendes Buch.
Am Wochenende schlafe ich lange.
Der Wind weht die Drachen hoch.
Wir pflanzen Blumen im Garten.
Der Frosch springt in den Teich.
Mia trinkt ein Glas Saft.
Die Tür ist offen.
Der Ball rollt unter das Auto.
Im Herbst sammeln wir Kastanien.
Mein Hund bellt ganz laut.
Wir fahren mit dem Bus zur Schule.
Das Eis schmeckt süß und kalt.
Die Schnecke kriecht langsam.
Im Wald wohnen viele Tiere.
Ich spiele mit meinem Bruder Fußball.
Die Lampe steht auf dem Tisch.
Der Vogel baut ein Nest.
Heute regnet es den ganzen Tag.
Wir brauchen einen Regenschirm.
Mein Vater arbeitet in einer Fabrik.
Die Kinder lachen über den Witz.
Der Apfel liegt im Korb.
Ich putze jeden Abend meine Zähne.
Der Hase hoppelt über das Feld.
Die Straße ist nass vom Regen.
Am Sonntag backen wir einen Kuchen.
Ich habe einen kleinen Hamster.
Die Blumen blühen im Frühling.
Wir spielen Verstecken im Garten.
Der Zahnarzt schaut in meinen Mund.
Mein Ball ist rund und bunt.
Die Feuerwehr kommt mit Blaulicht.
`,

dictation4: `
Im Herbst ziehen viele Vögel in den Süden.
Nach der Schule mache ich zuerst meine Hausaufgaben.
Die Kinder freuen sich auf die Sommerferien.
Der Briefträger bringt jeden Morgen die Post.
Unser Lehrer erklärt die Aufgabe ganz genau.
Am Wochenende fahren wir mit dem Zug zu meinen Großeltern.
Der Igel rollt sich zusammen, wenn er Angst hat.
Ich weiß, dass du gern Fußball spielst.
Meine Mutter gießt jeden Tag die Blumen auf dem Balkon.
Im Frühling wachsen die ersten Blumen auf der Wiese.
Der Fuchs schleicht leise durch den dunklen Wald.
Wir müssen uns beeilen, weil der Bus gleich kommt.
Beim Fußballspiel hat unsere Mannschaft gewonnen.
Der kleine Junge schaut aus dem Fenster.
Im Winter ist es draußen oft sehr kalt und glatt.
Die Klasse macht einen Ausflug in den Wald.
Am Nachmittag spielen wir im Hof Verstecken.
Der Hund bellt, als es an der Tür klingelt.
Meine Freundin wohnt in der Nähe der Schule.
Der Bäcker steht jeden Morgen sehr früh auf.
In den Ferien fahren wir ans Meer und bauen Sandburgen.
Die Feuerwehr löscht das Feuer in der Scheune.
Ich ziehe mir eine warme Mütze und dicke Handschuhe an.
Der Schmetterling fliegt von Blüte zu Blüte.
Paul hat seinen Schlüssel verloren und sucht ihn überall.
Auf dem Markt kaufen wir Äpfel, Birnen und Pflaumen.
Die Sonne geht am Abend hinter den Bergen unter.
Der Arzt sagt, dass ich viel trinken soll.
Im Zoo füttert der Tierpfleger die hungrigen Löwen.
Wir haben im Garten ein Vogelhaus gebaut.
Das Wasser im Schwimmbad ist heute ziemlich kühl.
Nachts leuchten die Sterne am Himmel.
Mein Opa erzählt gern Geschichten von früher.
Die Schüler schreiben einen Brief an den Bürgermeister.
Beim Basteln brauchen wir Schere, Kleber und Papier.
Der Wind bläst die bunten Blätter von den Bäumen.
Am Bahnhof warten viele Leute auf den Zug.
Die Katze schleicht sich an die Maus heran.
Der Fluss fließt durch das kleine Dorf.
Ich freue mich, dass du zu meinem Geburtstag kommst.
Die Straßenbahn hält direkt vor unserem Haus.
Im Wald riecht es nach Moos und Pilzen.
Auf dem Bauernhof gibt es Kühe, Schweine und Hühner.
Der Junge fährt vorsichtig über die Straße.
Wir essen heute Abend Kartoffeln mit Quark.
Meine Schwester übt jeden Tag Klavier.
Als es dunkel wurde, gingen wir nach Hause.
Die Biene sammelt Nektar und macht daraus Honig.
Im Klassenzimmer hängt eine große Landkarte.
Das Eichhörnchen versteckt Nüsse für den Winter.
Der Ritter wohnte in einer großen Burg.
Nach dem Regen sehen wir einen bunten Regenbogen.
Lukas schießt den Ball genau ins Tor.
Die Lehrerin fragt, wer die Antwort weiß.
Wir dürfen heute länger aufbleiben.
Der Kapitän steuert das Schiff durch den Sturm.
Die Erde dreht sich einmal am Tag um sich selbst.
Im Museum sehen wir die Knochen von einem Dinosaurier.
Weil es schneit, bauen wir einen riesigen Schneemann.
Der Hamster schläft am Tag und ist in der Nacht wach.
Am Ende des Schuljahres bekommen wir unser Zeugnis.
Meine Eltern lesen mir abends eine Geschichte vor.
Der Wecker klingelt jeden Morgen um sieben Uhr.
Die Bienen summen fleißig in den Obstbäumen.
`,

// Reading texts: k = class, q = questions.
// Multiple choice: "question|*right answer|wrong|wrong" (the * marks the right one, order does not matter).
// True or false: "RF:statement|r" (richtig) or "RF:statement|f" (falsch).
reading: [
{ k: 3, title: "Bello und der Ball", text: `Tom hat einen kleinen Hund. Er heißt Bello und hat ein braunes Fell mit einem weißen Fleck am Ohr. Jeden Nachmittag gehen Tom und Bello in den Park. Dort wirft Tom einen roten Ball, und Bello rennt hinterher.
Eines Tages fliegt der Ball in einen Teich. Bello springt sofort ins Wasser und holt den Ball zurück. Danach ist er ganz nass und schüttelt sich. Tom lacht, denn jetzt ist auch er nass.`,
  q: ["Wie heißt der Hund?|*Bello|Bruno|Rex", "Welche Farbe hat der Ball?|*rot|blau|gelb", "Wohin fliegt der Ball?|*in einen Teich|auf einen Baum|über einen Zaun", "RF:Bello hat ein schwarzes Fell.|f", "RF:Am Ende ist auch Tom nass.|r", "Wann gehen die beiden in den Park?|*jeden Nachmittag|jeden Morgen|nur am Sonntag"] },
{ k: 3, title: "Der Geburtstag", text: `Heute ist Mias neunter Geburtstag. Schon am Morgen steht ein Kuchen mit neun Kerzen auf dem Tisch. Mia pustet alle Kerzen auf einmal aus. Von ihren Eltern bekommt sie ein neues Fahrrad.
Am Nachmittag kommen fünf Freundinnen zu Besuch. Sie spielen Topfschlagen und Schatzsuche im Garten. Zum Abendessen gibt es Pizza. Mia findet, dass es der schönste Tag des Jahres ist.`,
  q: ["Wie alt wird Mia?|*neun Jahre|acht Jahre|zehn Jahre", "Was bekommt Mia von ihren Eltern?|*ein Fahrrad|einen Hund|ein Buch", "Wie viele Freundinnen kommen?|*fünf|drei|sieben", "Was gibt es zum Abendessen?|*Pizza|Nudeln|Würstchen", "RF:Mia pustet die Kerzen auf einmal aus.|r", "RF:Die Kinder spielen im Wohnzimmer Schatzsuche.|f"] },
{ k: 3, title: "Der Igel im Herbst", text: `Im Herbst werden die Tage kürzer und es wird kalt. Der Igel frisst jetzt besonders viel: Käfer, Würmer und Schnecken. So bekommt er eine dicke Fettschicht.
Dann sucht er sich ein warmes Versteck unter einem Laubhaufen. Dort hält er seinen Winterschlaf. Er schläft bis zum Frühling und isst in dieser Zeit nichts. Wenn es wieder warm wird, wacht er auf und hat großen Hunger.`,
  q: ["Was frisst der Igel?|*Käfer, Würmer und Schnecken|Nüsse und Beeren|Gras und Blätter", "Wo schläft der Igel im Winter?|*unter einem Laubhaufen|in einem Baum|im Wasser", "Bis wann schläft der Igel?|*bis zum Frühling|bis Weihnachten|bis zum Sommer", "RF:Im Winterschlaf frisst der Igel viel.|f", "RF:Der Igel frisst sich vor dem Winter eine Fettschicht an.|r"] },
{ k: 3, title: "Ein Tag am Meer", text: `In den Sommerferien fährt Familie Berger ans Meer. Am Strand baut Lukas mit seiner Schwester Emma eine große Sandburg. Papa liest unter dem Sonnenschirm ein Buch.
Später gehen alle im Meer schwimmen. Die Wellen sind hoch und Emma quietscht vor Freude. Am Abend essen sie Fisch in einem kleinen Restaurant am Hafen. Lukas sammelt noch schnell ein paar Muscheln für seine Oma.`,
  q: ["Wann fährt die Familie ans Meer?|*in den Sommerferien|in den Winterferien|zu Ostern", "Was macht Papa am Strand?|*Er liest ein Buch.|Er schläft.|Er baut eine Burg.", "Was essen sie am Abend?|*Fisch|Pizza|Pommes", "Für wen sammelt Lukas Muscheln?|*für seine Oma|für Emma|für seinen Freund", "RF:Die Wellen sind klein.|f", "RF:Emma ist die Schwester von Lukas.|r"] },
{ k: 3, title: "Die neue Mitschülerin", text: `Am Montag kommt ein neues Mädchen in die Klasse 3b. Sie heißt Aylin und ist mit ihrer Familie aus Hamburg hergezogen. Die Lehrerin, Frau Klein, setzt sie neben Sophie.
In der Pause steht Aylin allein am Zaun. Sophie fragt sie: „Willst du mit uns Seilspringen?" Aylin nickt und lächelt. Nach der Pause sind die beiden schon Freundinnen. Sophie zeigt Aylin nach der Schule den Weg zur Bücherei.`,
  q: ["Wie heißt das neue Mädchen?|*Aylin|Sophie|Lea", "Woher kommt sie?|*aus Hamburg|aus München|aus Köln", "Wie heißt die Lehrerin?|*Frau Klein|Frau Groß|Frau Berger", "Was spielen die Mädchen in der Pause?|*Seilspringen|Fangen|Fußball", "RF:Aylin steht in der Pause allein am Zaun.|r", "RF:Sophie zeigt Aylin den Weg zum Schwimmbad.|f"] },
{ k: 3, title: "Der Schneemann", text: `In der Nacht hat es viel geschneit. Am Morgen ist alles weiß. Ben und seine Freundin Lina ziehen ihre dicken Jacken, Mützen und Handschuhe an und laufen in den Garten.
Sie rollen drei große Kugeln und setzen sie aufeinander. Als Nase nehmen sie eine Karotte, die Augen sind zwei Kohlestücke. Ben schenkt dem Schneemann seinen alten Schal. Am Nachmittag scheint die Sonne, und der Schneemann wird immer kleiner.`,
  q: ["Was nehmen die Kinder als Nase?|*eine Karotte|einen Stein|einen Knopf", "Wie viele Kugeln rollen sie?|*drei|zwei|vier", "Was schenkt Ben dem Schneemann?|*seinen alten Schal|seine Mütze|einen Besen", "Warum wird der Schneemann kleiner?|*Die Sonne scheint.|Es regnet.|Ein Hund frisst ihn.", "RF:Lina ist Bens Schwester.|f", "RF:Die Augen sind aus Kohle.|r"] },
{ k: 3, title: "Beim Bäcker", text: `Jeden Samstag darf Paula allein zum Bäcker gehen. Mama gibt ihr fünf Euro. Paula soll sechs Brötchen und ein Brot kaufen.
Die Bäckerin heißt Frau Sommer und ist sehr freundlich. Sie gibt Paula noch ein kleines Rosinenbrötchen zum Probieren. Auf dem Heimweg isst Paula das Rosinenbrötchen. Zu Hause zählt Mama das Wechselgeld: Es sind fünfzig Cent.`,
  q: ["Wann geht Paula zum Bäcker?|*jeden Samstag|jeden Montag|jeden Tag", "Wie viele Brötchen soll sie kaufen?|*sechs|fünf|zehn", "Wie heißt die Bäckerin?|*Frau Sommer|Frau Winter|Frau Klein", "Wie viel Wechselgeld bringt Paula zurück?|*fünfzig Cent|einen Euro|zwei Euro", "RF:Paula isst das Rosinenbrötchen erst zu Hause.|f", "RF:Mama gibt Paula fünf Euro.|r"] },
{ k: 3, title: "Die Katze Minka", text: `Minka ist eine graue Katze mit grünen Augen. Sie wohnt bei Familie Schulz. Am liebsten liegt sie in der Sonne auf der Fensterbank.
Morgens bekommt Minka Futter aus einer Dose, abends trockenes Futter. Wenn Leo nach Hause kommt, springt sie auf seinen Schoß und schnurrt. Nachts geht Minka gern auf Mäusejagd. Einmal hat sie eine Maus mit ins Haus gebracht. Mama hat laut geschrien!`,
  q: ["Welche Farbe hat Minka?|*grau|schwarz|weiß", "Wo liegt Minka am liebsten?|*auf der Fensterbank|im Bett|im Keller", "Was macht Minka nachts gern?|*Sie jagt Mäuse.|Sie schläft im Körbchen.|Sie spielt mit Leo.", "Welche Farbe haben Minkas Augen?|*grün|blau|braun", "RF:Minka schnurrt auf Leos Schoß.|r", "RF:Papa hat wegen der Maus geschrien.|f"] },
{ k: 3, title: "Der Ausflug in den Zoo", text: `Die Klasse 3a macht einen Ausflug in den Zoo. Sie fahren mit dem Bus. Zuerst besuchen sie die Affen. Ein kleiner Affe schneidet Grimassen, und alle Kinder lachen.
Danach sehen sie die Elefanten. Der größte Elefant spritzt mit seinem Rüssel Wasser. Bei den Pinguinen gibt es gerade Fütterung: Sie bekommen frische Fische. Zum Schluss kauft sich jedes Kind ein Eis. Müde und glücklich fahren sie zurück zur Schule.`,
  q: ["Wie fährt die Klasse zum Zoo?|*mit dem Bus|mit dem Zug|mit dem Fahrrad", "Welche Tiere besuchen sie zuerst?|*die Affen|die Elefanten|die Pinguine", "Was bekommen die Pinguine?|*frische Fische|Bananen|Brot", "Was macht der größte Elefant?|*Er spritzt Wasser.|Er schläft.|Er frisst Heu.", "RF:Am Ende kauft jedes Kind ein Eis.|r", "RF:Die Kinder fahren traurig zurück.|f"] },
{ k: 3, title: "Das verlorene Kuscheltier", text: `Lotta hat einen Teddy. Er heißt Brummi und ist schon ganz alt. Lotta nimmt ihn überall mit hin.
Nach einem Besuch auf dem Spielplatz ist Brummi plötzlich weg. Lotta weint. Papa und Lotta gehen zurück und suchen überall: unter der Rutsche, im Sandkasten und bei der Schaukel. Schließlich finden sie Brummi auf einer Bank. Ein netter Mann hat ihn dorthin gesetzt. Lotta drückt ihren Teddy ganz fest.`,
  q: ["Wie heißt Lottas Teddy?|*Brummi|Bruno|Teddy", "Wo verliert Lotta den Teddy?|*auf dem Spielplatz|in der Schule|im Bus", "Wo finden sie den Teddy?|*auf einer Bank|im Sandkasten|unter der Rutsche", "Wer sucht mit Lotta?|*Papa|Mama|Oma", "RF:Brummi ist ein neuer Teddy.|f", "RF:Ein Mann hat den Teddy auf die Bank gesetzt.|r"] },
{ k: 3, title: "Die Sonnenblume", text: `Im Frühling steckt Emil einen Sonnenblumenkern in die Erde. Jeden Tag gießt er ihn mit Wasser. Nach einer Woche sieht er ein kleines grünes Pflänzchen.
Die Pflanze wächst und wächst. Im Sommer ist sie größer als Emil! Oben hat sie eine riesige gelbe Blüte. Bienen und Hummeln fliegen um die Blüte herum. Im Herbst sammelt Emil die Kerne. Einige isst er, die anderen bekommen die Vögel im Winter.`,
  q: ["Was steckt Emil in die Erde?|*einen Sonnenblumenkern|eine Kartoffel|einen Apfelkern", "Wann sieht er das erste Pflänzchen?|*nach einer Woche|nach einem Tag|nach einem Monat", "Welche Farbe hat die Blüte?|*gelb|rot|blau", "Wer bekommt im Winter Kerne?|*die Vögel|die Hühner|die Hamster", "RF:Im Sommer ist die Sonnenblume kleiner als Emil.|f", "RF:Emil gießt den Kern jeden Tag.|r"] },
{ k: 3, title: "Ein Regentag", text: `Heute regnet es schon den ganzen Tag. Jonas und seine Schwester Hanna dürfen nicht draußen spielen. Zuerst ist ihnen langweilig.
Dann hat Hanna eine Idee: Sie bauen eine Höhle aus Decken und Kissen im Wohnzimmer. Mit einer Taschenlampe lesen sie in der Höhle Bücher. Mama bringt ihnen Kakao und Kekse. Am Abend sagt Jonas: „Regentage sind gar nicht so schlimm!"`,
  q: ["Warum dürfen die Kinder nicht draußen spielen?|*Es regnet.|Sie sind krank.|Es ist zu dunkel.", "Wer hat die Idee mit der Höhle?|*Hanna|Jonas|Mama", "Woraus bauen sie die Höhle?|*aus Decken und Kissen|aus Holz|aus Kartons", "Was bringt Mama?|*Kakao und Kekse|Saft und Äpfel|Tee und Kuchen", "RF:Die Kinder lesen mit einer Taschenlampe.|r", "RF:Am Abend findet Jonas Regentage schlimm.|f"] },
{ k: 4, title: "Die Honigbiene", text: `Honigbienen leben in einem Bienenstock. In einem Volk wohnen bis zu 50.000 Bienen, aber nur eine Königin. Die Königin legt jeden Tag viele Eier. Die meisten Bienen sind Arbeiterinnen.
Die Arbeiterinnen fliegen von Blüte zu Blüte und sammeln Nektar und Blütenstaub. Dabei bestäuben sie die Pflanzen, und so können Früchte wachsen. Aus dem Nektar machen die Bienen im Stock Honig. Wenn eine Biene eine gute Futterquelle gefunden hat, tanzt sie für die anderen. So zeigt sie ihnen den Weg.`,
  q: ["Wie viele Königinnen gibt es in einem Bienenvolk?|*eine|zwei|zehn", "Was sammeln die Arbeiterinnen?|*Nektar und Blütenstaub|Wasser und Sand|Blätter und Zweige", "Wie zeigt eine Biene den anderen den Weg?|*Sie tanzt.|Sie summt laut.|Sie fliegt voraus.", "Warum sind Bienen wichtig für Früchte?|*Sie bestäuben die Pflanzen.|Sie gießen die Pflanzen.|Sie fressen Schädlinge.", "RF:Die meisten Bienen sind Arbeiterinnen.|r", "RF:Honig wird aus Blütenstaub gemacht.|f"] },
{ k: 4, title: "Der Fuchs und der Rabe", text: `Ein Rabe hatte ein großes Stück Käse gefunden. Er setzte sich damit auf einen hohen Ast. Da kam ein hungriger Fuchs vorbei und sah den Käse.
„Guten Tag, lieber Rabe", sagte der Fuchs freundlich. „Was hast du für schöne Federn! Wenn deine Stimme genauso schön ist, bist du der König aller Vögel." Der Rabe fühlte sich sehr geschmeichelt. Er öffnete seinen Schnabel und wollte singen. Da fiel der Käse hinunter, und der Fuchs schnappte ihn sich. Lachend lief er davon.
Diese Geschichte ist eine Fabel. Sie will uns sagen: Glaube nicht jedem, der dir schmeichelt.`,
  q: ["Was hatte der Rabe gefunden?|*ein Stück Käse|ein Stück Brot|eine Wurst", "Was lobte der Fuchs zuerst?|*die Federn des Raben|den Schnabel des Raben|das Nest des Raben", "Warum fiel der Käse hinunter?|*Der Rabe öffnete den Schnabel zum Singen.|Der Wind blies ihn weg.|Der Ast brach ab.", "Was für eine Geschichte ist das?|*eine Fabel|ein Märchen|ein Gedicht", "Was ist die Lehre der Geschichte?|*Glaube nicht jedem, der dir schmeichelt.|Teile immer dein Essen.|Raben singen schön.", "RF:Der Fuchs war satt.|f"] },
{ k: 4, title: "Leben im Mittelalter", text: `Vor etwa 800 Jahren lebten viele Menschen in Deutschland auf dem Land. Die meisten waren Bauern. Sie arbeiteten von früh bis spät auf den Feldern. Einen großen Teil ihrer Ernte mussten sie dem Burgherrn abgeben.
Der Burgherr wohnte mit seiner Familie auf einer Burg. Die Burg hatte dicke Mauern, Türme und oft einen Graben mit Wasser. Über eine Zugbrücke kam man hinein. Im Burghof gab es einen Brunnen, Ställe und eine Schmiede. Ritter beschützten die Burg. Kinder gingen damals meistens nicht zur Schule, sondern mussten früh mitarbeiten.`,
  q: ["Vor wie vielen Jahren war das ungefähr?|*vor 800 Jahren|vor 80 Jahren|vor 8000 Jahren", "Was waren die meisten Menschen?|*Bauern|Ritter|Händler", "Wie kam man in die Burg hinein?|*über eine Zugbrücke|durch einen Tunnel|mit einer Leiter", "Wer beschützte die Burg?|*Ritter|Bauern|Kinder", "RF:Die meisten Kinder gingen damals zur Schule.|f", "RF:Die Bauern mussten einen Teil der Ernte abgeben.|r"] },
{ k: 4, title: "Das Klassenfest", text: `Die Klasse 4c plant ein Abschiedsfest, denn nach den Sommerferien wechseln alle Kinder auf eine neue Schule. In der Klassenratsstunde sammeln sie Ideen. Elias möchte eine Disco, Marie wünscht sich ein Picknick im Park, und Ole schlägt ein Theaterstück vor.
Weil sich die Klasse nicht einigen kann, stimmen sie ab. Das Picknick bekommt die meisten Stimmen. Jedes Kind bringt etwas mit: Obst, Saft, Muffins oder Brezeln. Am Ende des Festes schenken die Kinder ihrer Lehrerin ein Fotoalbum mit Bildern aus vier Schuljahren. Frau Yilmaz hat Tränen in den Augen.`,
  q: ["Warum plant die Klasse ein Fest?|*Die Kinder wechseln auf eine neue Schule.|Die Lehrerin hat Geburtstag.|Es ist Weihnachten.", "Wer wünscht sich ein Picknick?|*Marie|Elias|Ole", "Wie entscheidet die Klasse?|*Sie stimmen ab.|Die Lehrerin entscheidet.|Sie losen.", "Was schenken die Kinder der Lehrerin?|*ein Fotoalbum|Blumen|ein Buch", "RF:Ole möchte eine Disco.|f", "RF:Die Lehrerin heißt Frau Yilmaz.|r"] },
{ k: 4, title: "Der Wasserkreislauf", text: `Wasser ist immer unterwegs. Wenn die Sonne auf Meere, Seen und Flüsse scheint, wird das Wasser warm. Ein Teil davon verdunstet: Es wird zu unsichtbarem Wasserdampf und steigt in die Luft.
Hoch oben ist es kalt. Dort kühlt der Wasserdampf ab und bildet winzige Tröpfchen. Viele Tröpfchen zusammen sehen wir als Wolken. Werden die Tropfen zu schwer, fallen sie als Regen auf die Erde. Im Winter fällt oft Schnee. Das Wasser versickert im Boden oder fließt in Bäche und Flüsse und schließlich zurück ins Meer. Dann beginnt alles von vorn.`,
  q: ["Was passiert, wenn Wasser verdunstet?|*Es wird zu Wasserdampf.|Es wird zu Eis.|Es wird salzig.", "Woraus bestehen Wolken?|*aus winzigen Wassertröpfchen|aus Rauch|aus Staub", "Wann fällt Regen?|*wenn die Tropfen zu schwer werden|wenn die Sonne scheint|wenn es windig ist", "Wohin fließt das Wasser am Ende?|*zurück ins Meer|in den Himmel|in die Wüste", "RF:Hoch oben in der Luft ist es warm.|f", "RF:Wasserdampf ist unsichtbar.|r"] },
{ k: 4, title: "Die mutige Ella", text: `Ella fährt jeden Tag mit dem Fahrrad zur Schule. An einem Morgen sieht sie an der Kreuzung einen alten Mann. Er ist gestolpert und liegt auf dem Gehweg. Seine Einkäufe sind über den Boden verstreut.
Viele Leute gehen einfach vorbei. Ella aber steigt ab und fragt: „Haben Sie sich wehgetan?" Der Mann hält sich das Knie. Ella ruft mit dem Handy ihrer Mutter an, das sie für Notfälle dabei hat. Dann sammelt sie die Äpfel und Dosen ein. Nach ein paar Minuten kommt Ellas Mutter mit dem Auto und bringt den Mann nach Hause. In der Schule erzählt Ella ihrer Klasse davon, und die Lehrerin lobt sie.`,
  q: ["Womit fährt Ella zur Schule?|*mit dem Fahrrad|mit dem Bus|mit dem Roller", "Was ist dem Mann passiert?|*Er ist gestolpert.|Er hat sich verlaufen.|Er hat sein Geld verloren.", "Wen ruft Ella an?|*ihre Mutter|die Polizei|ihre Lehrerin", "Was macht Ella mit den Einkäufen?|*Sie sammelt sie ein.|Sie lässt sie liegen.|Sie bringt sie in die Schule.", "RF:Viele Leute helfen dem Mann sofort.|f", "RF:Die Lehrerin lobt Ella.|r"] },
{ k: 4, title: "Fledermäuse", text: `Fledermäuse sind die einzigen Säugetiere, die wirklich fliegen können. Ihre Flügel sind eigentlich Hände: Zwischen den langen Fingern ist eine dünne Haut gespannt.
Am Tag schlafen Fledermäuse kopfüber in Höhlen, auf Dachböden oder in alten Bäumen. Erst in der Dämmerung gehen sie auf die Jagd. Obwohl es dunkel ist, finden sie Mücken und Motten sicher. Sie stoßen dazu sehr hohe Töne aus, die wir Menschen nicht hören können. Das Echo verrät ihnen, wo sich ein Insekt befindet. Eine einzige Fledermaus kann in einer Nacht mehrere tausend Mücken fressen. Im Winter halten Fledermäuse Winterschlaf.`,
  q: ["Woraus bestehen die Flügel einer Fledermaus?|*aus Haut zwischen langen Fingern|aus Federn|aus Schuppen", "Wie schlafen Fledermäuse?|*kopfüber|im Nest|im Wasser", "Wie finden sie im Dunkeln ihre Beute?|*mit dem Echo ihrer Töne|mit ihrer Nase|mit großen Augen", "Was fressen Fledermäuse?|*Mücken und Motten|Früchte und Nüsse|Fische", "RF:Fledermäuse sind Vögel.|f", "RF:Im Winter halten Fledermäuse Winterschlaf.|r"] },
{ k: 4, title: "Ein Brief an Oma", text: `Liebe Oma,
vielen Dank für das tolle Paket zu meinem Geburtstag! Über das Buch über Vulkane habe ich mich besonders gefreut. Ich habe es schon zur Hälfte gelesen. Wusstest du, dass es auch unter dem Meer Vulkane gibt?
In der Schule haben wir gerade das Thema Wald. Letzte Woche waren wir mit dem Förster unterwegs und haben Spuren von Rehen gefunden. Nächsten Monat schreiben wir eine Mathearbeit, dafür übe ich jeden Tag das Einmaleins.
In den Herbstferien möchte ich dich gern besuchen. Mama sagt, wir kommen mit dem Zug. Ich freue mich schon auf deinen Apfelkuchen!
Viele liebe Grüße
dein Finn`,
  q: ["Wer schreibt den Brief?|*Finn|Oma|Mama", "Warum bedankt sich Finn?|*für ein Geburtstagspaket|für einen Besuch|für ein Zeugnis", "Worüber ist das Buch?|*über Vulkane|über den Wald|über Rehe", "Mit wem waren die Kinder im Wald?|*mit dem Förster|mit Oma|mit dem Bäcker", "Wann möchte Finn Oma besuchen?|*in den Herbstferien|in den Sommerferien|an Weihnachten", "RF:Finn hat das Buch schon ganz gelesen.|f"] },
{ k: 4, title: "Der Löwenzahn", text: `Den Löwenzahn kennt fast jedes Kind. Er wächst auf Wiesen, am Wegrand und sogar in Ritzen zwischen Pflastersteinen. Seinen Namen hat er von seinen Blättern: Sie haben gezackte Ränder, die an die Zähne eines Löwen erinnern.
Im Frühling leuchten seine Blüten gelb. Später wird aus jeder Blüte eine weiße, flauschige Kugel, die Pusteblume. Sie besteht aus vielen kleinen Schirmchen. An jedem Schirmchen hängt ein Samen. Wenn der Wind weht oder ein Kind pustet, fliegen die Schirmchen davon. Wo sie landen, kann ein neuer Löwenzahn wachsen. Die Blätter kann man übrigens essen, zum Beispiel im Salat. Auch Kaninchen fressen sie gern.`,
  q: ["Woher hat der Löwenzahn seinen Namen?|*von seinen gezackten Blättern|von seiner gelben Farbe|von seinen Wurzeln", "Was ist eine Pusteblume?|*eine weiße Kugel aus Schirmchen|eine gelbe Blüte|ein Blatt", "Was hängt an jedem Schirmchen?|*ein Samen|ein Tautropfen|eine Biene", "Wer frisst Löwenzahnblätter gern?|*Kaninchen|Katzen|Hunde", "RF:Löwenzahn wächst nur in Gärten.|f", "RF:Man kann Löwenzahnblätter im Salat essen.|r"] },
{ k: 4, title: "Der Wettlauf", text: `Beim Sportfest will Jana unbedingt den 50-Meter-Lauf gewinnen. Seit Wochen trainiert sie jeden Nachmittag im Park. Ihre größte Konkurrentin ist Nele aus der Parallelklasse, die letztes Jahr gewonnen hat.
Am Tag des Sportfestes ist Jana sehr aufgeregt. Beim Startschuss läuft sie los, so schnell sie kann. Kurz vor dem Ziel stolpert Nele und fällt hin. Jana zögert einen Moment. Dann bleibt sie stehen und hilft Nele auf. Gemeinsam laufen sie ins Ziel – als Letzte.
Bei der Siegerehrung bekommt Jana keine Medaille für den Lauf. Aber die Schulleiterin überreicht ihr eine besondere Urkunde: für Fairness. Nele und Jana sind seitdem gute Freundinnen.`,
  q: ["Welchen Lauf will Jana gewinnen?|*den 50-Meter-Lauf|den 100-Meter-Lauf|den Staffellauf", "Wo trainiert Jana?|*im Park|in der Turnhalle|im Stadion", "Was passiert kurz vor dem Ziel?|*Nele stolpert und fällt hin.|Jana verliert ihren Schuh.|Es beginnt zu regnen.", "Wofür bekommt Jana eine Urkunde?|*für Fairness|für den ersten Platz|für schnelles Laufen", "RF:Jana gewinnt den Lauf.|f", "RF:Nele hat im letzten Jahr gewonnen.|r"] },
{ k: 4, title: "Mülltrennung", text: `In Deutschland trennen die meisten Familien ihren Müll. Dafür gibt es verschiedene Tonnen. In die blaue Tonne kommen Papier und Pappe, zum Beispiel alte Zeitungen und Kartons. In die gelbe Tonne oder den gelben Sack kommen Verpackungen aus Plastik und Metall, etwa Joghurtbecher und Konservendosen.
Obstschalen, Kaffeesatz und Gemüsereste gehören in die braune Biotonne. Daraus wird Kompost, also gute Erde. Glasflaschen bringt man zum Glascontainer, getrennt nach Weiß-, Grün- und Braunglas. Was nicht wiederverwertet werden kann, kommt in die graue oder schwarze Restmülltonne.
Durch das Trennen können viele Stoffe recycelt werden. So schonen wir die Umwelt und sparen Rohstoffe.`,
  q: ["Wohin gehört eine alte Zeitung?|*in die blaue Tonne|in die gelbe Tonne|in die Biotonne", "Wohin gehört ein Joghurtbecher?|*in die gelbe Tonne|in die blaue Tonne|zum Glascontainer", "Was entsteht aus dem Biomüll?|*Kompost|Papier|Plastik", "Wohin bringt man Glasflaschen?|*zum Glascontainer|in die Restmülltonne|in die Biotonne", "RF:Glas wird nach Farben getrennt.|r", "RF:Bananenschalen gehören in die gelbe Tonne.|f"] },
{ k: 4, title: "Der kleine Drache Funkel", text: `Hoch oben in den Bergen lebte ein kleiner Drache namens Funkel. Alle anderen Drachen konnten Feuer speien, nur Funkel nicht. Wenn er es versuchte, kamen aus seinem Maul nur bunte Seifenblasen. Die großen Drachen lachten ihn aus, und Funkel war oft traurig.
Eines Winters wurde es so kalt, dass der Bergsee zufror. Die Drachenkinder wollten Schlittschuh laufen, aber das Eis war voller Schnee. Die großen Drachen pusteten Feuer – und schmolzen dabei Löcher ins Eis. Da probierte es Funkel. Seine Seifenblasen rollten sanft über das Eis und fegten den Schnee weg, ohne etwas kaputt zu machen.
Von diesem Tag an lachte niemand mehr über Funkel. Er war der Einzige, der die Eisbahn sauber machen konnte.`,
  q: ["Wo lebte Funkel?|*in den Bergen|am Meer|im Wald", "Was kam aus Funkels Maul?|*bunte Seifenblasen|kleine Flammen|Schneeflocken", "Was passierte, als die großen Drachen Feuer pusteten?|*Sie schmolzen Löcher ins Eis.|Der Schnee wurde bunt.|Das Eis wurde dicker.", "Warum lachte am Ende niemand mehr über Funkel?|*Nur er konnte die Eisbahn sauber machen.|Er konnte plötzlich Feuer speien.|Er war der größte Drache.", "RF:Funkel war zuerst oft traurig.|r", "RF:Der Bergsee fror im Sommer zu.|f"] },
{ k: 4, title: "Rezept: Obstsalat", text: `Für einen bunten Obstsalat für vier Personen brauchst du: zwei Äpfel, zwei Bananen, eine Orange, eine Handvoll Weintrauben und den Saft einer halben Zitrone.
So geht es: Wasche zuerst die Äpfel und die Trauben gründlich. Schneide die Äpfel in kleine Stücke und entferne das Kerngehäuse. Schäle die Bananen und die Orange und schneide sie ebenfalls klein. Halbiere die Weintrauben. Gib alles in eine große Schüssel und träufle den Zitronensaft darüber. Der Zitronensaft sorgt dafür, dass die Äpfel und Bananen nicht braun werden. Rühre vorsichtig um.
Tipp: Lass dir beim Schneiden von einem Erwachsenen helfen!`,
  q: ["Für wie viele Personen ist das Rezept?|*für vier|für zwei|für sechs", "Was macht man zuerst?|*Äpfel und Trauben waschen|die Bananen schälen|den Zitronensaft darübergeben", "Wozu ist der Zitronensaft gut?|*Das Obst wird nicht braun.|Der Salat wird süßer.|Das Obst wird weich.", "Was macht man mit den Weintrauben?|*Man halbiert sie.|Man schält sie.|Man kocht sie.", "RF:Man braucht drei Bananen.|f", "RF:Beim Schneiden soll ein Erwachsener helfen.|r"] },
],
};

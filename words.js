// Témata a slova pro hru. Stačí upravit seznamy níže (každé slovo v uvozovkách, oddělené čárkou).
const THEMES = [
  {
    id: 'leto',
    name: 'Léto',
    emoji: '☀️',
    words: [
      'moře', 'písek', 'zmrzlina', 'sluníčko', 'plavky', 'dovolená', 'stan', 'kemp', 'bazén',
      'prázdniny', 'meloun', 'sluneční brýle', 'opalovací krém', 'ručník', 'pláž', 'vedro',
      'bouřka', 'duha', 'hamak', 'grilování', 'kolo', 'koupaliště', 'kšiltovka', 'sandály',
      'limonáda', 'výlet', 'rybník', 'táborák', 'komár', 'mušle', 'šnorchl', 'lehátko',
      'nafukovací matrace', 'kufr', 'pohlednice', 'letiště', 'karavan', 'jahody', 'třešně',
      'vodní pistole'
    ]
  },
  {
    id: 'zvirata',
    name: 'Zvířata',
    emoji: '🦁',
    words: [
      'pes', 'kočka', 'kůň', 'kráva', 'prase', 'slepice', 'žirafa', 'slon', 'lev', 'tygr',
      'medvěd', 'vlk', 'liška', 'zajíc', 'veverka', 'ježek', 'žába', 'had', 'želva', 'krokodýl',
      'opice', 'tučňák', 'delfín', 'velryba', 'žralok', 'chobotnice', 'motýl', 'včela', 'pavouk',
      'mravenec', 'sova', 'orel', 'papoušek', 'králík', 'křeček', 'klokan', 'panda', 'hroch',
      'nosorožec', 'zebra', 'velbloud'
    ]
  },
  {
    id: 'barvy',
    name: 'Barvy',
    emoji: '🎨',
    words: [
      'červená', 'modrá', 'zelená', 'žlutá', 'oranžová', 'fialová', 'růžová', 'hnědá', 'černá',
      'bílá', 'šedá', 'zlatá', 'stříbrná', 'tyrkysová', 'béžová', 'vínová', 'krémová',
      'nebesky modrá', 'trávově zelená', 'citronově žlutá', 'duha', 'paleta', 'pastelky',
      'malíř', 'štětec', 'temperové barvy', 'semafor', 'chameleon', 'odstín', 'barevný',
      'světlá', 'tmavá', 'neonová', 'pruhovaná', 'puntíkatá', 'kostkovaná'
    ]
  },
  {
    id: 'jidlo',
    name: 'Jídlo',
    emoji: '🍕',
    words: [
      'pizza', 'špagety', 'řízek', 'bramborový salát', 'svíčková', 'knedlíky', 'palačinky',
      'koláč', 'chleba', 'rohlík', 'máslo', 'sýr', 'šunka', 'vejce', 'jablko', 'banán',
      'pomeranč', 'hroznové víno', 'brambory', 'mrkev', 'rajče', 'okurka', 'polévka',
      'čokoláda', 'bonbon', 'hamburger', 'hranolky', 'kečup', 'med', 'jogurt', 'mléko',
      'káva', 'čaj', 'džus', 'bábovka', 'trdelník', 'párek', 'guláš', 'smažený sýr', 'popcorn'
    ]
  },
  {
    id: 'skola',
    name: 'Škola',
    emoji: '🎒',
    words: [
      'tabule', 'křída', 'sešit', 'penál', 'pero', 'tužka', 'guma', 'pravítko', 'aktovka',
      'učitel', 'ředitel', 'spolužák', 'přestávka', 'zvonění', 'známka', 'jednička',
      'domácí úkol', 'písemka', 'vysvědčení', 'lavice', 'třída', 'tělocvik', 'matematika',
      'čeština', 'dějepis', 'zeměpis', 'angličtina', 'kreslení', 'hudebka', 'jídelna',
      'šatna', 'školní výlet', 'kalkulačka', 'mapa', 'globus', 'slovník', 'učebnice',
      'diktát', 'svačina', 'pastelky'
    ]
  },
  {
    id: 'domov',
    name: 'Domov',
    emoji: '🏠',
    words: [
      'postel', 'gauč', 'stůl', 'židle', 'lednice', 'sporák', 'trouba', 'pračka', 'vysavač',
      'televize', 'lampa', 'koberec', 'záclona', 'okno', 'dveře', 'schody', 'balkon', 'zahrada',
      'garáž', 'koupelna', 'sprcha', 'vana', 'záchod', 'zrcadlo', 'hrnec', 'pánev', 'talíř',
      'lžíce', 'vidlička', 'nůž', 'hrnek', 'polštář', 'peřina', 'skříň', 'police', 'klíč',
      'zvonek', 'žehlička', 'kuchyně', 'střecha'
    ]
  },
  {
    id: 'priroda',
    name: 'Příroda',
    emoji: '🌳',
    words: [
      'strom', 'les', 'hora', 'řeka', 'jezero', 'louka', 'skála', 'květina', 'tráva', 'houba',
      'list', 'kámen', 'vodopád', 'jeskyně', 'sopka', 'ostrov', 'poušť', 'mraky', 'déšť',
      'sníh', 'mlha', 'vítr', 'blesk', 'slunce', 'měsíc', 'hvězda', 'mech', 'šiška', 'žalud',
      'potok', 'údolí', 'ledovec', 'kaluž', 'led', 'pramen', 'duha', 'maliny', 'borůvky',
      'rosa', 'mýtina'
    ]
  },
  {
    id: 'prace',
    name: 'Povolání',
    emoji: '👷',
    words: [
      'lékař', 'hasič', 'policista', 'kuchař', 'pekař', 'řezník', 'pilot', 'řidič', 'zedník',
      'truhlář', 'elektrikář', 'instalatér', 'zahradník', 'farmář', 'malíř', 'popelář',
      'listonoš', 'kadeřník', 'prodavač', 'zdravotní sestra', 'zubař', 'veterinář',
      'programátor', 'novinář', 'herec', 'spisovatel', 'astronaut', 'voják', 'číšník',
      'švadlena', 'knihovnice', 'architekt', 'právník', 'fotograf', 'mechanik', 'cukrář',
      'plavčík', 'učitel', 'klaun', 'kominík'
    ]
  },
  {
    id: 'vanoce',
    name: 'Vánoce',
    emoji: '🎄',
    words: [
      'stromeček', 'dárky', 'Ježíšek', 'kapr', 'cukroví', 'vánočka', 'betlém', 'ozdoby',
      'svíčka', 'adventní věnec', 'andělíček', 'perníčky', 'koledy', 'štědrý večer', 'jmelí',
      'Mikuláš', 'čert', 'anděl', 'punč', 'silvestr', 'ohňostroj', 'dárkový papír', 'stuha',
      'třpytky', 'řetěz na stromek', 'špička na stromek', 'zvonky', 'sob', 'sáňky', 'komín',
      'vánoční přání', 'rozbalování dárků', 'zimní prázdniny', 'bramborový salát', 'rybí polévka',
      'zvonění zvonečku', 'vánoční trhy', 'adventní kalendář', 'cukrová hůl', 'vánoční pohádka'
    ]
  },
  {
    id: 'zima',
    name: 'Zima',
    emoji: '❄️',
    words: [
      'sníh', 'sněhulák', 'sáňky', 'lyže', 'brusle', 'bobování', 'kopec', 'rukavice', 'čepice',
      'šála', 'bunda', 'zimní boty', 'led', 'rampouch', 'vločka', 'kamna', 'krb', 'horký čaj',
      'kakao', 'deka', 'mráz', 'vánice', 'sněhová koule', 'iglú', 'ledovka', 'lopata na sníh',
      'zimní spánek', 'hokej', 'snowboard', 'ponožky', 'teplý svetr', 'termoska', 'zamrzlý rybník',
      'jinovatka', 'bambule', 'lyžařský vlek', 'horská chata', 'sněhová vánice', 'kožich', 'chlad'
    ]
  },
  {
    id: 'doprava',
    name: 'Doprava',
    emoji: '🚗',
    words: [
      'auto', 'autobus', 'tramvaj', 'vlak', 'metro', 'letadlo', 'loď', 'kolo', 'motorka',
      'koloběžka', 'traktor', 'popelářský vůz', 'sanitka', 'hasičské auto', 'policejní auto',
      'kamion', 'taxi', 'helikoptéra', 'parník', 'ponorka', 'raketa', 'lanovka', 'semafor',
      'přechod pro chodce', 'benzinka', 'dálnice', 'křižovatka', 'kruhový objezd', 'nádraží',
      'zastávka', 'jízdenka', 'řidičák', 'helma', 'bezpečnostní pás', 'brzda', 'volant', 'zácpa',
      'parkoviště', 'výtah', 'eskalátor'
    ]
  },
  {
    id: 'sport',
    name: 'Sport',
    emoji: '⚽',
    words: [
      'fotbal', 'hokej', 'tenis', 'basketbal', 'volejbal', 'plavání', 'běh', 'gymnastika',
      'lyžování', 'cyklistika', 'šachy', 'box', 'judo', 'házená', 'florbal', 'badminton',
      'stolní tenis', 'golf', 'atletika', 'skok do dálky', 'hod oštěpem', 'veslování',
      'jízda na koni', 'horolezectví', 'míč', 'branka', 'raketa', 'hokejka', 'rozhodčí',
      'píšťalka', 'medaile', 'pohár', 'stadion', 'trenér', 'penalta', 'dres', 'olympiáda',
      'maraton', 'trampolína', 'skateboard'
    ]
  },
  {
    id: 'pohadky',
    name: 'Pohádky',
    emoji: '🏰',
    words: [
      'princezna', 'princ', 'drak', 'král', 'královna', 'čaroděj', 'čarodějnice', 'víla',
      'trpaslík', 'obr', 'Červená karkulka', 'Popelka', 'Šípková Růženka', 'Sněhurka',
      'Hloupý Honza', 'zlatá rybka', 'kouzelná hůlka', 'zámek', 'hrad', 'džin', 'rytíř', 'meč',
      'vodník', 'Budulínek', 'Kocour v botách', 'Paleček', 'kouzelné zrcadlo', 'létající koberec',
      'sedm trpaslíků', 'skleněný střevíček', 'perníková chaloupka', 'Jeníček a Mařenka',
      'Zlatovláska', 'Mrazík', 'Pinocchio', 'zlatá husa', 'lesní skřítek', 'vlk a sedm kozlátek',
      'kouzelný prsten', 'zakletý princ', 'pán prstenů'
    ]
  },
  {
    id: 'hracky',
    name: 'Hračky a hry',
    emoji: '🧸',
    words: [
      'panenka', 'autíčko', 'medvídek', 'lego', 'stavebnice', 'puzzle', 'kostky', 'karty',
      'člověče nezlob se', 'pexeso', 'plyšák', 'balón', 'švihadlo', 'hula hop', 'koloběžka',
      'skluzavka', 'houpačka', 'pískoviště', 'robot', 'papírový drak', 'bublifuk', 'bábovičky',
      'skákání panáka', 'schovávaná', 'honička', 'dáma', 'domino', 'stolní fotbal', 'videohra',
      'tablet', 'plastelína', 'vláčkodráha', 'domeček pro panenky', 'kolotoč', 'dětské hřiště',
      'kuželky', 'bumerang', 'frisbee', 'kreslicí tabule', 'hrací karty'
    ]
  },
  {
    id: 'staty',
    name: 'Státy',
    emoji: '🌍',
    words: [
      'Česko', 'Slovensko', 'Polsko', 'Německo', 'Rakousko', 'Maďarsko', 'Francie', 'Itálie',
      'Španělsko', 'Portugalsko', 'Velká Británie', 'Irsko', 'Nizozemsko', 'Belgie', 'Švýcarsko',
      'Švédsko', 'Norsko', 'Dánsko', 'Finsko', 'Řecko', 'Chorvatsko', 'Turecko', 'Rusko',
      'Ukrajina', 'Čína', 'Japonsko', 'Indie', 'Egypt', 'Austrálie', 'Kanada', 'USA', 'Mexiko',
      'Brazílie', 'Argentina', 'Kuba', 'Island', 'Thajsko', 'Jihoafrická republika',
      'Nový Zéland', 'Spojené arabské emiráty'
    ]
  },
  {
    id: 'telo',
    name: 'Části těla',
    emoji: '🧠',
    words: [
      'hlava', 'vlasy', 'čelo', 'obočí', 'řasy', 'oko', 'nos', 'ucho', 'ústa', 'zub', 'jazyk',
      'krk', 'rameno', 'paže', 'loket', 'zápěstí', 'ruka', 'dlaň', 'prst', 'palec', 'nehet',
      'hruď', 'záda', 'břicho', 'pupek', 'bok', 'noha', 'stehno', 'koleno', 'lýtko', 'kotník',
      'chodidlo', 'pata', 'žebra', 'páteř', 'srdce', 'plíce', 'žaludek', 'játra', 'ledviny',
      'mozek', 'lebka', 'brada', 'tvář'
    ]
  },
  {
    id: 'ovoce',
    name: 'Ovoce a zelenina',
    emoji: '🍎',
    words: [
      'jablko', 'banán', 'hruška', 'švestka', 'meruňka', 'broskev', 'višně', 'jahody', 'maliny',
      'borůvky', 'ostružiny', 'rybíz', 'angrešt', 'citron', 'limetka', 'grapefruit', 'mandarinka',
      'ananas', 'kiwi', 'mango', 'granátové jablko', 'hrozny', 'fík', 'datle', 'kokos', 'avokádo',
      'paprika', 'cibule', 'česnek', 'zelí', 'květák', 'brokolice', 'špenát', 'salát',
      'ředkvička', 'celer', 'petržel', 'dýně', 'kukuřice', 'hrách', 'fazole', 'cuketa', 'lilek',
      'kedlubna', 'červená řepa', 'pórek', 'mrkev', 'rajče', 'okurka', 'brambora'
    ]
  },
  {
    id: 'obleceni',
    name: 'Oblečení',
    emoji: '👕',
    words: [
      'tričko', 'košile', 'kalhoty', 'kraťasy', 'sukně', 'šaty', 'svetr', 'mikina', 'bunda',
      'kabát', 'pláštěnka', 'čepice', 'šála', 'rukavice', 'ponožky', 'punčocháče', 'boty',
      'tenisky', 'sandály', 'pantofle', 'gumáky', 'kozačky', 'plavky', 'pyžamo', 'spodní prádlo',
      'kravata', 'pásek', 'šle', 'motýlek', 'kšiltovka', 'klobouk', 'šátek', 'brýle', 'hodinky',
      'náramek', 'náhrdelník', 'prsten', 'náušnice', 'taška', 'batoh', 'peněženka', 'zástěra',
      'župan', 'oblek', 'rifle'
    ]
  },
  {
    id: 'hudba',
    name: 'Hudba',
    emoji: '🎸',
    words: [
      'kytara', 'klavír', 'housle', 'flétna', 'bubny', 'trumpeta', 'saxofon', 'harfa',
      'akordeon', 'kontrabas', 'violoncello', 'klarinet', 'tuba', 'xylofon', 'foukací harmonika',
      'varhany', 'triangl', 'tamburína', 'mikrofon', 'reproduktor', 'sluchátka', 'koncert',
      'orchestr', 'dirigent', 'kapela', 'refrén', 'melodie', 'rytmus', 'nota', 'houslový klíč',
      'pěvecký sbor', 'festival', 'diskotéka', 'gramofonová deska', 'rádio', 'hitparáda',
      'karaoke', 'hymna', 'ukolébavka', 'nahrávací studio'
    ]
  },
  {
    id: 'vesmir',
    name: 'Vesmír',
    emoji: '🚀',
    words: [
      'slunce', 'měsíc', 'Země', 'Mars', 'Jupiter', 'Saturn', 'Venuše', 'Merkur', 'Uran',
      'Neptun', 'planeta', 'hvězda', 'galaxie', 'Mléčná dráha', 'kometa', 'meteorit', 'asteroid',
      'černá díra', 'raketa', 'raketoplán', 'kosmonaut', 'družice', 'vesmírná stanice',
      'dalekohled', 'souhvězdí', 'Velký vůz', 'zatmění', 'úplněk', 'UFO', 'mimozemšťan',
      'gravitace', 'beztíže', 'skafandr', 'přistání na Měsíci', 'sluneční soustava',
      'oběžná dráha', 'supernova', 'kráter', 'observatoř', 'padající hvězda'
    ]
  },
  {
    id: 'naradi',
    name: 'Nářadí',
    emoji: '🔧',
    words: [
      'kladivo', 'šroubovák', 'kleště', 'pilka', 'vrtačka', 'vrták', 'hřebík', 'šroub', 'matice',
      'hoblík', 'metr', 'vodováha', 'štětec', 'váleček', 'lopata', 'motyka', 'hrábě', 'krumpáč',
      'sekera', 'kolečko', 'žebřík', 'svěrák', 'brusný papír', 'lepidlo', 'izolepa',
      'zahradní hadice', 'kosa', 'sekačka', 'nůžky na živý plot', 'montážní klíč', 'pilník',
      'dláto', 'prodlužovačka', 'baterka', 'montážní pěna', 'aku šroubovák', 'stavební přilba',
      'pracovní rukavice', 'sbíječka', 'míchačka'
    ]
  },
  {
    id: 'technika',
    name: 'Technika',
    emoji: '💻',
    words: [
      'počítač', 'notebook', 'myš', 'klávesnice', 'monitor', 'tiskárna', 'mobil', 'tablet',
      'nabíječka', 'kabel', 'wifi', 'internet', 'e-mail', 'heslo', 'aplikace', 'program', 'soubor',
      'složka', 'flash disk', 'fotoaparát', 'dron', 'dálkový ovladač', 'herní konzole',
      'virtuální realita', 'chytré hodinky', 'robotický vysavač', '3D tiskárna', 'bluetooth',
      'baterie', 'displej', 'kamera', 'router', 'server', 'umělá inteligence', 'vyhledávač',
      'sociální sítě', 'stahování', 'zálohování', 'virus', 'hacker'
    ]
  },
  {
    id: 'cesko',
    name: 'Česká místa',
    emoji: '🏙️',
    words: [
      'Praha', 'Brno', 'Ostrava', 'Plzeň', 'Liberec', 'Olomouc', 'České Budějovice',
      'Hradec Králové', 'Pardubice', 'Zlín', 'Karlovy Vary', 'Ústí nad Labem', 'Jihlava',
      'Kutná Hora', 'Český Krumlov', 'Telč', 'Tábor', 'Znojmo', 'Mikulov', 'Karlův most',
      'Pražský hrad', 'Staroměstské náměstí', 'Petřín', 'Vyšehrad', 'Říp', 'Sněžka', 'Šumava',
      'Krkonoše', 'Jeseníky', 'Lipno', 'Macocha', 'Pravčická brána', 'Lednice', 'Hluboká',
      'Karlštejn', 'Křivoklát', 'Moravský kras', 'Orlík', 'Vltava', 'Labe'
    ]
  },
  {
    id: 'kancelar',
    name: 'Kancelář',
    emoji: '💼',
    words: [
      'stůl', 'židle', 'schůzka', 'porada', 'šéf', 'kolega', 'kopírka', 'sešívačka', 'děrovačka',
      'razítko', 'složka', 'kalendář', 'diář', 'poznámkový blok', 'lepicí papírky', 'kávovar',
      'zasedací místnost', 'prezentace', 'projektor', 'termín odevzdání', 'přesčas', 'výplata',
      'dovolená', 'pracovní smlouva', 'pracovní pohovor', 'firemní večírek', 'obědová pauza',
      'nástěnka', 'telefon', 'sluchátka s mikrofonem', 'videohovor', 'tabulka', 'zpráva',
      'faktura', 'objednávka', 'zákazník', 'home office', 'kancelářská židle', 'výtah', 'kravata'
    ]
  },
  {
    id: 'pantomima',
    name: 'Pantomima',
    emoji: '🎭',
    mime: true, // nikdo nemluví, napovídá se jen gesty a pohyby (jednoduché činnosti)
    words: [
      'spát', 'jíst', 'pít', 'běhat', 'skákat', 'plavat', 'tančit', 'zpívat', 'smát se',
      'plakat', 'bát se', 'zlobit se', 'kýchat', 'zívat', 'kašlat', 'mrznout', 'čistit si zuby',
      'mýt si ruce', 'sprchovat se', 'česat se', 'telefonovat', 'fotit', 'malovat', 'psát',
      'číst', 'vařit', 'řídit auto', 'jezdit na kole', 'hrát fotbal', 'hrát na kytaru',
      'hrát na klavír', 'bubnovat', 'lyžovat', 'bruslit', 'házet míč', 'chytat míč', 'mávat',
      'tleskat', 'přemýšlet', 'hledat', 'čekat', 'utíkat', 'šeptat', 'křičet', 'vysávat',
      'zametat', 'žehlit', 'mýt nádobí', 'krájet', 'míchat', 'nakupovat', 'klepat na dveře',
      'houpat se', 'rybařit', 'zvedat činky', 'být robot', 'být duch', 'boxovat', 'veslovat'
    ]
  },
  {
    id: 'oslavy',
    name: 'Oslavy',
    emoji: '🎂',
    words: [
      'narozeniny', 'dort', 'svíčky na dortu', 'přání', 'dárek', 'balónek', 'párty', 'hosté',
      'pozvánka', 'oslavenec', 'konfety', 'girlanda', 'přípitek', 'šampaňské', 'ohňostroj',
      'svatba', 'nevěsta', 'ženich', 'snubní prsten', 'svatební dort', 'výročí', 'promoce',
      'křtiny', 'Silvestr', 'Velikonoce', 'pomlázka', 'kraslice', 'Halloween', 'dýňová lucerna',
      'maškarní bál', 'karneval', 'kostým', 'pálení čarodějnic', 'dětský den', 'Den matek',
      'Valentýn', 'tanec', 'hudba na party', 'svíčka', 'kolotoč'
    ]
  },
  {
    id: 'napoje',
    name: 'Nápoje',
    emoji: '🥤',
    words: [
      'voda', 'minerálka', 'džus', 'limonáda', 'kola', 'čaj', 'káva', 'kakao', 'mléko',
      'smoothie', 'pivo', 'víno', 'šampaňské', 'koktejl', 'ledový čaj', 'pomerančový džus',
      'jablečný džus', 'horká čokoláda', 'espresso', 'cappuccino', 'svařák', 'punč', 'kofola',
      'sodovka', 'energetický nápoj', 'mléčný koktejl', 'voda s citronem', 'bylinkový čaj',
      'mátový čaj', 'sirup', 'kefír', 'nealkoholické pivo', 'čaj s medem', 'ledová káva',
      'slamka', 'sklenice', 'láhev', 'hrnek', 'džbán', 'kostky ledu', 'smoothie', 'bubble tea', 'bezlepkové pivo'
    ]
  }
];

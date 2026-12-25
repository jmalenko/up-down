# Hádej slovo – funkční specifikace

Specifikace popisuje, co aplikace dělá

## 1. Účel

Zábavná hra na hádání slov pro rodinu a kamarády (princip „Heads Up“). Jeden hráč
(**hádající**) hádá slovo, které vidí ostatní (**napovídající**). Kolo trvá jednu minutu a
cílem je uhodnout co nejvíc slov. Hra se hraje na jednom zařízení.

## 2. Platforma a nasazení

| Položka | Stav |
|---|---|
| Typ aplikace | Statická webová stránka (HTML + CSS + JavaScript), žádný server, žádné závislosti, žádný build |
| Nasazení | GitHub Pages, větev `main`, kořenová složka: `https://jmalenko.github.io/up-down/` |
| Jazyk rozhraní | Čeština (jediný jazyk) |
| Zařízení | Počítač (klávesnice + myš) a mobil nebo tablet (dotyk + senzory pohybu) |
| Orientace | Na výšku i na šířku |
| Spojení | Nutné HTTPS (kvůli senzorům pohybu); po načtení stránky hra internet nepotřebuje |
| Ukládání dat | Žádné. Výsledky, nastavení ani historie se neukládají |

Aplikace rozlišuje zařízení podle způsobu ovládání (`pointer: coarse` = dotykové zařízení,
tedy mobil nebo tablet; jinak počítač). Neřídí se šířkou okna ani User-Agentem.

## 3. Pojmy

- **Hádající** – drží telefon u čela displejem ven (nebo se na obrazovku nedívá), slovo nevidí.
- **Napovídající** – ostatní hráči, slovo vidí a napovídají.
- **Kolo** – jedna minuta hádání jednoho tématu.
- **Téma** – pojmenovaný seznam slov.
- **Střed (výchozí poloha)** – poloha telefonu, od které se měří naklonění (viz kap. 9).

## 4. Obrazovky a přechody

Aplikace má šest obrazovek; vždy je viditelná právě jedna.

```
 Úvod ──[Hrát / Enter / Mezerník]──► Výběr tématu ──[téma]──► Odpočet 3‑2‑1 ──► Hra (60 s) ──► Výsledky
  │ ▲                                    ▲  ▲                      │               │             │
  │ └──────[← Úvod / Esc]────────────────┘  └──────────[Esc]───────┴───[Esc]───────┘             │
  │                                         └────────────────[Další kolo / Enter]────────────────┘
  └──[Vyzkoušet naklánění]──► Test naklánění ──[← Zpět / Esc]──► Úvod
```

| Obrazovka | Účel |
|---|---|
| Úvod | Název hry, tlačítko Hrát, návod |
| Test naklánění | Ověření, že senzory v telefonu fungují (jen mobil) |
| Výběr tématu | Mřížka témat |
| Odpočet | 3‑2‑1 před kolem |
| Hra | Zobrazené slovo, odpočet zbývajícího času |
| Výsledky | Skóre a seznamy slov |

## 5. Úvodní obrazovka

- Zobrazí animovaný název „Hádej slovo“, podtitul a velké tlačítko **▶ Hrát**, pohyblivé
  emoji jako dekoraci a sekci **Jak se hraje**.
- Sekce *Jak se hraje* obsahuje karty:
  1. **🎯 Pravidla** (vždy) – výběr tématu, hádající se nedívá, napovídající nesmí říct slovo,
     minuta na hádání, výsledky; poznámka o pantomimě.
  2. **⌨️ Na počítači** (jen na počítači) – ovládání klávesami.
  3. **📱 Na mobilu** (jen na mobilu/tabletu) – ovládání nakláněním a tlačítko
     **🔧 Vyzkoušet naklánění**.
- Obě karty ovládání mají **stejnou stavbu**: každý řádek má vlevo **ikonu výsledku**, pak
  „tlačítko“ (klávesa nebo gesto) a stručný popis.

  | Ikona | Počítač | Mobil |
  |---|---|---|
  | ✅ | `Mezerník` slovo uhodnuto | `⬆️ Nahoru` naklonit telefon, slovo uhodnuto |
  | ⏭️ | `Levý Ctrl` nevím, další slovo | `⬇️ Dolů` naklonit telefon, další slovo |
  | ↩️ | `Esc` zpět | `Podržet čas` prst na číslu s časem (1 s): ukončit kolo, zpět na témata |
  | ▶️ / 📱 | `Enter` další kolo po výsledcích | `U čela` telefon drží hádající displejem ven |

  Pod kartou pro počítač je poznámka „🖱️ Slova jde označit i tlačítky na obrazovce.“
- Karta pro opačné zařízení se nezobrazuje.
- **▶ Hrát** přejde na výběr tématu. Na dotykovém zařízení zároveň zapne celou obrazovku
  a požádá o přístup k senzorům pohybu (viz kap. 9 a 10).
- Klávesy: Enter nebo Mezerník = Hrát.

## 6. Výběr tématu

- Mřížka tlačítek, každé s emoji a názvem. Pořadí: nejdřív všechna běžná témata, pak
  **🎭 Pantomima**, nakonec **🎲 Mix všeho**.
- **Mix všeho** obsahuje slova ze všech běžných témat bez duplicit; **pantomima je do mixu
  nezařazena** (má jiná pravidla).
- Kliknutí na téma spustí odpočet. Na dotykovém zařízení zároveň zapne celou obrazovku
  (pokud ještě není) a požádá o přístup k senzorům.
- Tlačítko **← Úvod** (nebo Esc) vrací na úvodní obrazovku.

Témata (počty slov odpovídají `words.js`):

| Téma | Slov | Téma | Slov |
|---|---|---|---|
| ☀️ Léto | 40 | 🏰 Pohádky | 41 |
| 🦁 Zvířata | 41 | 🧸 Hračky a hry | 40 |
| 🎨 Barvy | 36 | 🌍 Státy | 40 |
| 🍕 Jídlo | 40 | 🧠 Části těla | 44 |
| 🎒 Škola | 40 | 🍎 Ovoce a zelenina | 50 |
| 🏠 Domov | 40 | 👕 Oblečení | 45 |
| 🌳 Příroda | 40 | 🎸 Hudba | 40 |
| 👷 Povolání | 40 | 🚀 Vesmír | 40 |
| 🎄 Vánoce | 40 | 🔧 Nářadí | 40 |
| ❄️ Zima | 40 | 💻 Technika | 40 |
| 🚗 Doprava | 40 | 🏙️ Česká místa | 40 |
| ⚽ Sport | 40 | 💼 Kancelář | 40 |
| 🎂 Oslavy | 40 | 🥤 Nápoje | 43 |
| 🎭 Pantomima | 59 | 🎲 Mix všeho | slova všech běžných témat bez duplicit |

Slova a témata se upravují přímo v souboru `words.js`.

## 7. Průběh kola

### 7.1 Odpočet

- Zobrazí název a emoji tématu, velké číslo **3 → 2 → 1** (každé 1 s) a nápovědu
  „Připravte se…“. U pantomimy je nápověda „Pantomima: nikdo nesmí mluvit, napovídá se jen gesty!“.
- Každé číslo doprovází krátké pípnutí a na mobilu krátké zavibrování (60 ms); po odpočtu zazní delší vyšší tón a začne kolo.
- Na mobilu se poloha telefonu zapamatuje jako střed (viz kap. 9) **jen během poslední sekundy
  odpočtu**, tedy při čísle **1**. Během čísel 3 a 2 si hádající telefon ještě umisťuje (a může
  s ním mávat), a to střed neovlivní. Střed se po startu kola dál sám posouvá za polohou telefonu
  (viz kap. 9.2). V návodu to záměrně není: je to technický detail, hráč se ho nemusí učit.
- Esc zruší odpočet a vrátí na výběr tématu.

### 7.2 Hra

- Délka kola je **60 sekund**.
- Uprostřed obrazovky je aktuální slovo. Velikost písma se automaticky přizpůsobí, aby se
  slovo vešlo (začíná na 16 % šířky nebo 26 % výšky okna podle toho, co je menší, a zmenšuje
  se po 10 % nejvýše do 20 px); po změně velikosti okna nebo otočení telefonu se přepočítá.
- U pantomimy je nahoře doplňující text „🎭 Bez slov – jen pantomima!“.
- Vpravo dole je odpočet zbývajících sekund. Posledních 10 sekund je zbarveno červeně a bliká.
  V posledních 5 sekundách každou sekundu zazní tiché pípnutí.
- **Označení slova:**
  - *Uhodnuto* – slovo se přidá do uhodnutých, zazní vyšší tón, obrazovka krátce (0,22 s)
    zezelená.
  - *Nevím / další slovo* – slovo se přidá do přeskočených, zazní nižší tón, obrazovka krátce
    zčervená.
  - Na mobilu při každém označení slova telefon **krátce zavibruje** (60 ms), ať už slovo
    označí naklonění, nebo tlačítko.
  - Po označení se hned zobrazí další slovo.
- **Výběr dalšího slova:** slova se berou z promíchaného balíčku. Když balíček dojde, doplní se
  slovy, která se v tomto kole ještě neuhodla (hlavně přeskočená a dosud neukázaná). Pokud se
  uhodlo vše, začne se znovu od všech slov tématu. Slovo, které bylo právě označeno, se
  neobjeví hned znovu.
- Po uplynutí času kolo skončí, zazní dlouhý hluboký tón, na mobilu telefon **dlouze zavibruje**
  (600 ms) a zobrazí se výsledky.
- Esc (počítač) nebo **podržení prstu na čísle se zbývajícími sekundami po dobu 1 s** (mobil; funguje i
  myší) přeruší kolo a vrátí na výběr tématu; výsledky se v tom případě nezobrazí. Při držení se
  číslo zvětšuje a zčervená; když prst puštěný dřív nebo sjede z čísla, nic se nestane. Po přerušení
  krátce zavibruje.

### 7.3 Ovládání ve hře

| Akce | Počítač | Mobil |
|---|---|---|
| Uhodnuto | Mezerník nebo tlačítko „Uhodnuto“ | Naklonit telefon **nahoru** (displej ke stropu) |
| Nevím / další slovo | Levý Ctrl nebo tlačítko „Nevím“ | Naklonit telefon **dolů** (displej k podlaze) |
| Přerušit kolo | Esc | Podržet prst na čísle se zbývajícími sekundami (1 s) |

Tlačítka „Nevím“ a „Uhodnuto“ se zobrazují na počítači vždy. Na mobilu jsou **schovaná**, pokud
senzor pohybu posílá data; jinak (přístup zamítnut, nepodporováno) zůstávají zobrazená, aby hru
šlo dál ovládat. Na mobilu se u tlačítek nezobrazují klávesové zkratky (Levý Ctrl, Mezerník,
Enter), protože na mobilu nejsou relevantní. Totéž platí pro tlačítko „Další kolo“ na výsledcích.

## 8. Výsledky

- Velké číslo = počet uhodnutých slov.
- Popisek: počet se správným skloňováním („1 uhodnuté slovo“, „2–4 uhodnutá slova“,
  „0 a 5+ uhodnutých slov“), hodnocení a název tématu, např.
  „3 uhodnutá slova · Zahřívací kolo! (Léto)“.

| Uhodnuto | Hodnocení |
|---|---|
| 0 | Příště to vyjde! |
| 1–3 | Zahřívací kolo! |
| 4–7 | Pěkný výsledek! |
| 8–11 | Skvělé! |
| 12 a víc | Jste mistři hádání! |

- Dva seznamy: **Uhodnuto** a **Přeskočeno** (prázdný seznam se zobrazí jako „—“). Na úzké
  obrazovce (do 600 px) jsou pod sebou.
- Tlačítko **Další kolo** (nebo Enter) vrací na **výběr tématu** (ne rovnou do dalšího kola).

## 9. Ovládání nakláněním (mobil)

Hádající drží telefon u čela displejem ven. Klopením telefonu označuje slova.

### 9.1 Měření

- Používá se událost `devicemotion` a složka gravitace kolmá na displej (osa *z*, v jednotkách g).
  Ta je stejná na výšku i na šířku, takže detekce funguje v obou orientacích.
- Svisle držený telefon má hodnotu kolem 0; displej ke stropu se blíží +1, displej k podlaze −1.
- Hodnota se převede na **úhel `asin(z)` ve stupních**: o kolik stupňů nad vodorovnou rovinou míří
  kolmice k displeji (+90° ke stropu, 0° vodorovně, −90° k podlaze). Je to **sklon nahoru/dolů**,
  nikoli úhel mezi dvěma vektory v prostoru. Díky tomu nevadí, jestli je telefon na výšku nebo na
  šířku ani že se hádající otočí k jinému divákovi (to sklon nahoru/dolů nemění); akcelerometr
  by směr do stran stejně nepoznal.
- **Odchylka** od středu je rozdíl dvou takových úhlů, tedy v rozsahu −180° až +180°. Reálně se
  telefon za ±90° nedá naklonit (viz „Hranice u krajní polohy“ v kap. 9.3).
- Na iPhonu se znaménko otáčí (iOS ho hlásí opačně). Nastavení směru pro uživatele neexistuje.

### 9.2 Střed a odchylka

- Měří se **odchylka od středu**, ne absolutní úhel. Hádající drží telefon „proti publiku“, takže
  při publiku sedícím na zemi míří střed dolů (např. −30°) a při stojícím publiku vodorovně (kolem
  0°). **Střed je omezen na rozsah −40° až +40°** (`centerLimitDeg`): telefon držený mimo tento
  rozsah střed jen „dotáhne“ na kraj rozsahu.
- **Úvodní nastavení středu:** ve hře během **poslední sekundy odpočtu**. Střed je **průměr**
  polohy telefonu za tuto sekundu. Na úvodních obrazovkách a v prvních dvou sekundách odpočtu se
  střed nemění.
- **Střed se ve hře stále posouvá k poloze telefonu** jako **vážený průměr** střed/poloha:

  `střed ← střed + (poloha telefonu − střed) · k · dt`

  kde `k` je rychlost přibližování za 1 s (`centerFollowPerSec`, výchozí 0,75) a `dt` je doba od
  minulého měření v sekundách. Dělení rychlostí měření je tedy zahrnuto (`dt`), takže výsledek
  nezávisí na tom, kolikrát za sekundu senzor měří. Přesně se počítá `1 − e^(−k·dt)`, což je pro
  malé `dt` totéž co `k·dt`, ale nikdy nepřestřelí. Důsledky:
  - Nepotřebuje žádnou definici „klidu“: chvění ruky střed jen mírně rozhoupe.
  - Když hádající telefon **přenese** (změní postoj, drží ho proti jinému publiku), střed se k němu
    přibližuje: po 1 s zbývá ~47 % vzdálenosti, po 3 s ~10 %.
  - Pomalý posun držení (třeba o 30° za 30 s) střed prakticky bez zpoždění následuje.
  - **Cena: střed sleduje i samotné gesto.** Při gestu střed ujede za telefonem ve směru gesta
    (naměřeno: po gestu a návratu je o 7 až 18° vedle, podle rychlosti gesta, typicky ~15°) a pak se
    ~3 s vrací. Další gesto stejným směrem by pak muselo být větší.
  - **Kompenzace při gestu:** v okamžiku, kdy se pohyb ohlásí, se střed hned posune o **15°
    proti směru gesta** (`gestureCompDeg`). Ujetí za telefonem, které pak při podržení a návratu
    následuje, ho vrátí zhruba k původní klidové poloze. Kompenzace se tedy nevyhodnocuje až po
    návratu; v měření vycházela u běžných gest stejně jako varianta „po návratu“ a je jednodušší.
  - Naměřeno (nejmenší amplituda, při které se zachytí všechna čtyři gesta po sobě; vyhlazení
    přidává ~10° k prahu, takže ideál je zhruba 45° nahoru a 55° dolů): při realistickém odstupu
    **2 s** mezi gesty (hráč potvrdí další slovo nejdřív za 2 s) **45° nahoru** (gesto 0,9 s), 50°
    (pomalé gesto 1,5 s), **60° dolů** a 70° (pomalé); bez kompenzace 50°, 55°, 65° a 70°. U rychlých
    gest po sobě s odstupem 0,3 s je rozdíl velký: 50° nahoru a 65° dolů proti 70° a 75°.
  - **Nezdařený pokus a opakování:** gesto, které nedosáhne prahu, nic nehlásí, ale střed se při něm
    také trochu pohne, takže opakování potřebuje o něco víc (naměřeno: pokus 38–40° a opakování
    po 1 s se zachytí od 50°; samotné první gesto od ~43°). Kompenzace se po nezdařeném pokusu neuplatní.
  - Větší `k` = střed telefon dožene rychleji, ale víc se mu při gestu „vzdá“; menší `k` = gesta se
    zachytí snáz, ale střed telefon dožene pomaleji (při `k = 0,3` zbývá po 3 s ještě ~40 %).
- Naměřený signál se **vyhlazuje** (časová konstanta 60 ms), takže chvění ruky a krátké špičky
  ze zrychlení (např. při prudkém zastavení telefonu) nepřekročí práh.

### 9.3 Vyhodnocení pohybu

Naměřená gravitace (osa *z*, v g) se hned převede na **úhel naklonění ve stupních**
(`úhel = asin(z)`); všechny prahy jsou ve **stupních** a jsou to **rozdíly proti středu**.
Větší číslo = je nutné telefonem otočit víc.

| Parametr (`tilt-detector.js`) | Hodnota | Význam |
|---|---|---|
| `upDeg` | 35° | O kolik stupňů nahoru od středu → uhodnuto |
| `downDeg` | 45° | O kolik stupňů dolů od středu → další slovo; **výraznější pohyb než nahoru** |
| `confirmMs` | 40 ms | Odchylka musí zůstat za prahem, jinak se pohyb neohlásí |
| `rearmFraction` | 0,5 | Odjištění po pohybu: telefon se musí vrátit aspoň na tuhle část prahu (nahoru na 17,5°, dolů na −22,5° od středu) |
| `rearmDwellMs` | 100 ms | Jak dlouho tam telefon musí zůstat |
| `centerFollowPerSec` | 0,75 /s | Rychlost, jakou se střed přibližuje k poloze telefonu (viz kap. 9.2); po 3 s zbývá ~10 % vzdálenosti |
| `gestureCompDeg` | 15° | V okamžiku ohlášení pohybu se střed posune o tolik proti směru gesta (kompenzuje ujetí středu za telefonem) |
| `centerLimitDeg` | 40° | Střed leží vždy v rozsahu −40° až +40° |
| `limitDeg` | 70° | Hranice pohybu nikdy dál než na tomto úhlu od svislice (viz níže) |

**Hranice u krajní polohy.** Telefon se nedá naklonit za 90° (displej přesně ke stropu nebo
k podlaze) a kvůli vyhlazení je potřeba ještě rezerva. Omezení středu na ±40° to samo **nevyřeší**:
při středu −40° by hranice „dolů“ padla příliš blízko konci (−75° a s vyhlazením potřeba ~−83°).
Proto se vzdálenost hranice zkracuje, aby hranice nepřesáhla `limitDeg`. Díky omezení středu není
vzdálenost nikdy menší než `limitDeg − centerLimitDeg` = 30°, takže není potřeba žádné minimum.
Příklady: střed 0° → hranice +35° / −45°; střed −40° → hranice −5° / −70° („dolů“ zkrácené na
30°); střed +40° → hranice +70° (zkrácené z 75°) / −5°. **Zkracování je důležité:** naměřeno při
klidové poloze −40° se pohyb dolů se zkrácením zachytí od amplitudy 35°, bez zkrácení ani při 50°
ne všechna; při +40° nahoru od 35° proti 40°.

Skutečná potřebná výchylka je kvůli vyhlazení o něco větší než práh. Při rychlém pohybu bez
zastavení na vrcholu je to zhruba o 10–15° víc; když telefon na vrcholu chvilku (≈ 100 ms) držíš,
stačí méně.

**Jedno naklonění = jedno označení.** Po ohlášení pohybu je detekce **zamčená**. Odjistí se, až
se telefon vrátí aspoň na polovinu prahu (viz `rearmFraction`) a chvíli tam zůstane. Do té doby se
nic neohlásí, takže:
- přestřelení na druhou stranu při návratu do svislé polohy se nepočítá jako opačný pohyb,
- chvění telefonu kolem hranice detekce nezpůsobí opakované označování (po ohlášení by se
  telefon musel vrátit o polovinu prahu zpět).

Zvláštní ochrana proti **třesení** telefonem v aplikaci není. Silné a rostoucí třesení po pohybu
může vyvolat další označení; při běžné hře se to neočekává.

**Dlouhé podržení nakloněného telefonu.** Střed telefon dožene, ale nejdál na ±40°. Po podržení
nahoře (+60°) nebo dole (−70°) a návratu zůstane detekce zamčená, dokud se střed k telefonu
nevrátí, takže se návrat **nehlásí** jako opačný pohyb. Ve hře se tedy nic nezblázní ani při
delším podržení.

Žádná ochranná prodleva po startu kola ani zvláštní „záchrana“ středu v aplikaci není: střed se
posouvá stále a pohyb se hlásí od první chvíle kola.

Citlivost se ladí v `tilt-detector.js`; hlavně `upDeg` a `downDeg`.

### 9.4 Oprávnění a podpora

- iPhone (Safari) se při prvním kliknutí (Hrát nebo výběr tématu) zeptá na povolení přístupu
  k pohybu. Při zamítnutí je nutné úplně zavřít Safari, otevřít stránku znovu a povolit.
- Pokud prohlížeč události pohybu nepodporuje nebo je neposílá, hra se ovládá tlačítky na
  obrazovce.

### 9.5 Test naklánění

Dostupný z úvodní obrazovky (karta „Na mobilu“).

1. **Bez odpočtu.** Sloupec (viz níže) se kreslí hned po otevření a od prvních dat ze senzoru
   ukazuje aktuální polohu.
2. **Střed** se v testu posouvá sám, stejně jako ve hře (průměrem s rychlostí `k`). Při každém
   otevření testu se nastaví na **první naměřenou polohu** (nezačíná tedy na staré poloze z
   minulého kola); když telefon přesuneš, střed se k němu přiblíží (po 3 s zbývá ~10 %). V testu
   není žádné tlačítko ani odpočet pro nastavení středu.
3. **Měření:** test používá **stejné vyhodnocení jako hra**. Šipka (semafor) po zachyceném pohybu
   svítí (**⬆️ Uhodnuto**, **⬇️ Další slovo**) **přesně do chvíle, kdy se telefon vrátí do uzkého
   středu** a detekce se odjistí (do poloviny prahu od středu a 100 ms tam zůstane). Pak zhasne a
   ukazuje **↔️ Připraveno**. Kam se má telefon vrátit, ukazuje čára návratu ve sloupci. Při
   zachyceném pohybu telefon krátce zavibruje.
4. **Rozložení podle orientace:**
   - **Na výšku: jeden sloupec.** Pod sebou nadpis, krátký popis, sloupec s popisky u čar a pod ním
     šipka (semafor s detektorem). Sloupec **vyplní zbytek výšky obrazovky**, šipka sedí u spodního
     okraje (žádná prázdná mezera).
   - **Na šířku: dva sloupce.** **Vlevo** je nadpis, krátký popis a semafor s detektorem (šipka se
     stavem). **Vpravo** je stejná vizualizace jako na výšku (sloupec s popisky u čar) přes **celou
     výšku obrazovky**, aby se celý svislý prostor využil pro vizualizaci. Oba sloupce jsou
     **stejně široké**; vizualizace je uprostřed pravého sloupce.
   - V obou orientacích jsou všechny hodnoty (sklon telefonu od svislice, střed, obě hranice) vidět
     jen jako popisky u čar ve sloupci ve stupních („teď“, „střed“, ⬆, ⬇, „svisle 0°“). Žádný
     další seznam hodnot v rozhraní není.
   - Kladné hodnoty znamenají displej ke stropu, záporné k podlaze. Rutinní stavový text se
     nezobrazuje; stavový řádek slouží jen pro chybové hlášky (senzor neposílá data, zamítnutý
     přístup, nepodporovaný prohlížeč).
5. **Sloupec** (nahoře displej ke stropu +90°, dole k podlaze −90°, dílky po 30°) znázorňuje:
   svislou polohu (přerušovaná čára, 0°), aktuální střed (oranžová), aktuální polohu telefonu
   (bílá, „teď“), hranici pro pohyb nahoru (zelená, střed + `upDeg`) a hranici pro pohyb dolů
   (červená, střed − `downDeg`). Oblasti za hranicemi jsou podbarvené zeleně a červeně. Popisky
   ukazují hodnoty ve stupních a vzájemně se nepřekrývají.
   **Čára návratu** (tečkovaná tyrkysová, **bez textu**) je vidět jen po ohlášení pohybu, dokud
   se telefon nevrátí: ukazuje úhel, ke kterému se musí telefon vrátit, aby se detekce odjistila
   (střed + `upDeg` · `rearmFraction` po pohybu nahoru, střed − `downDeg` · `rearmFraction` po pohybu
   dolů). Po návratu čára zmizí. Čára se pohybuje spolu se středem.
6. Pokud do 2,5 s po otevření nepřijdou žádná data, zobrazí se ❌ a vysvětlení (nutné HTTPS,
   povolené senzory, případně jiný prohlížeč).
7. Při zamítnutém přístupu nebo nepodporovaném prohlížeči se zobrazí příslušná zpráva.
8. Zpět: **← Zpět** nebo Esc.

## 10. Chování specifické pro mobil

- **Celá obrazovka:** při kliknutí na Hrát a na téma se na dotykových zařízeních zapne
  režim celé obrazovky (pokud ještě není zapnutý). Po vystoupení z něj ho další klik na téma
  zapne znovu. Safari na iPhonu režim celé obrazovky pro stránky nepodporuje; tam se nic nestane.
- **Displej nezhasíná:** po celou dobu, kdy je stránka otevřená a viditelná, drží aplikace zámek
  displeje (Screen Wake Lock). Po návratu na stránku (po schování nebo zamčení telefonu) se
  zámek získá znovu, případně při prvním dotyku nebo stisku klávesy.
- **Instrukce:** na úvodní obrazovce se zobrazují jen instrukce pro mobil (viz kap. 5).
- **Tlačítka ve hře** jsou schovaná, pokud senzor funguje (viz kap. 7.3).
- **Žádné klávesové zkratky:** na mobilu se nikde nezobrazují názvy kláves (u tlačítek ve hře
  ani na výsledcích); návod s klávesami se zobrazuje jen na počítači.
- **Vibrace:** krátká (60 ms) při každém čísle odpočtu 3‑2‑1 a při označení slova, dlouhá
  (600 ms) po uplynutí kola. Krátká
  vibrace se použije i v testu naklánění, když se zachytí nový směr. Vibrace se zapínají jen na
  dotykových zařízeních, a jen když je prohlížeč podporuje (Android ano, Safari na iPhonu ne).

## 11. Zvuky

Všechny zvuky jsou krátké syntetické tóny (Web Audio), žádné zvukové soubory. Pokud zvuk
není dostupný, hra funguje beze zvuku.

| Událost | Tón |
|---|---|
| Číslo odpočtu 3, 2, 1 | 660 Hz, 0,15 s |
| Začátek kola | 1320 Hz, 0,35 s |
| Uhodnuto | 988 Hz, 0,1 s |
| Nevím / další slovo | 330 Hz, 0,1 s |
| Posledních 5 s kola | 520 Hz, 0,08 s, jednou za sekundu |
| Konec kola | 300 Hz, 0,6 s |

## 12. Klávesové zkratky (počítač)

Opakované stisky při držení klávesy se ignorují.

| Obrazovka | Klávesa | Akce |
|---|---|---|
| Úvod | Enter, Mezerník | Přejít na výběr tématu |
| Výběr tématu | Esc | Zpět na úvod |
| Odpočet | Esc | Zrušit, zpět na výběr tématu |
| Hra | Mezerník | Uhodnuto |
| Hra | Levý Ctrl | Nevím / další slovo |
| Hra | Esc | Přerušit kolo, zpět na výběr tématu |
| Výsledky | Enter | Zpět na výběr tématu |
| Test naklánění | Esc | Zpět na úvod |

## 13. Omezení a známé limity

- Pouze čeština; žádná lokalizace.
- Žádné ukládání výsledků, žádný žebříček, žádný přehled více kol ani týmů; skóre platí jen pro
  poslední kolo a po návratu do menu se ztrácí.
- Délka kola (60 s) a délka odpočtu (3 s) se nedají měnit z rozhraní, jen v kódu (`game.js`,
  konstanty `ROUND_SECONDS`, `COUNTDOWN_SECONDS`).
- Citlivost naklánění se nedá nastavit z rozhraní; směr naklánění se neobrací (přepínač byl odstraněn).
  Na iPhonu i Androidu je směr řešen automaticky.
- Ovládání nakláněním ověřeno na Androidu. Na iPhonu záleží na verzi iOS a povolení přístupu
  k pohybu; celá obrazovka tam nefunguje.
- Zámek displeje (wake lock) nemusí fungovat ve starších prohlížečích (např. iOS před 16.4) ani
  při zapnutém úsporném režimu baterie.
- Vibrace nefungují v Safari na iPhonu (prohlížeč je pro stránky nepodporuje); tam hra
  odezvu na označení slova a konec kola dává jen zvukem.
- Pokud hádající po naklonění nevrátí telefon do uzkého středu, další označení se neprovede,
  dokud to neudělá (nebo dokud se telefon neustálí a střed se nepřesune, viz kap. 9.3).
- Pohyb „dolů“ vyžaduje výraznější naklonění než „nahoru“ a velmi krátký, jen lehký švih dolů
  se nemusí zachytit.
- Prahy naklánění jsou ověřené simulací, ne měřením na reálných telefonech; mohou vyžadovat doladění.
- Hra potřebuje jedno zařízení; není to síťová hra pro více zařízení.
- Pantomima nijak nehlídá, že hráči nemluví; jde jen o pravidlo hry zobrazené v hlavičce kola.

## 14. Struktura projektu

| Soubor | Obsah |
|---|---|
| `index.html` | Struktura všech obrazovek a texty návodu |
| `style.css` | Vzhled, responzivní chování, rozlišení počítače a mobilu |
| `game.js` | Logika hry, ovládání, zvuky, vibrace, celá obrazovka, zámek displeje, napojení senzoru |
| `tilt-detector.js` | Vyhodnocení naklonění (střed, vyhlazení, prahy, zamčení); bez závislosti na stránce |
| `words.js` | Témata a slova (`THEMES`) |
| `test/tilt-detector.test.js` | Automatické testy detekce naklánění |
| `SPECIFIKACE.md` | Tento dokument |

### Testy

Spouští se z kořene projektu příkazem `node --test` (vestavěný test runner v Node.js, nic se
neinstaluje). Testují jen `tilt-detector.js`: simulují signál ze senzoru (rampy a šum, 60 Hz) a
kontrolují chování detektoru, např. opakované naklonění, přestřelení při návratu, chvění u prahu,
nepřesouvání středu nebo to, že „dolů“ je těžší než „nahoru“.

Testy jsou syntetické; zelený výsledek **neznamená**, že detekce funguje na každém telefonu. Slouží k
tomu, aby se při ladění prahů nerozbil žádný dříve vyřešený případ. Ladění citlivosti na skutečném
telefonu nenahrazují (k tomu slouží test naklánění v aplikaci). Samotné `game.js` testy nepokrývají.

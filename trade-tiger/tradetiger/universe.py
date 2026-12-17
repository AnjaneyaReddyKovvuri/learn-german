"""The German share universe: DAX, MDAX, SDAX and TecDAX members.

Index membership changes every quarter. The list below is a curated snapshot
(Dec 2026, from the Deutsche Börse index pages via Wikipedia); `refresh_dax()`
pulls the current DAX 40 from Wikipedia so the biggest index stays current.
Symbols are Yahoo Finance Xetra symbols (suffix .DE, prices in EUR).
"""
from __future__ import annotations

import io
import urllib.request

import pandas as pd

# symbol;name;sector;indices (comma separated)
_RAW = """
ADS.DE;Adidas;Consumer;DAX
AIR.DE;Airbus;Aerospace & Defence;DAX
ALV.DE;Allianz;Insurance;DAX
BAS.DE;BASF;Chemicals;DAX
BAYN.DE;Bayer;Pharma & Healthcare;DAX
BEI.DE;Beiersdorf;Consumer;DAX
BMW.DE;BMW;Automotive;DAX
BNR.DE;Brenntag;Chemicals;DAX
CBK.DE;Commerzbank;Banks & Finance;DAX
CON.DE;Continental;Automotive;DAX
DTG.DE;Daimler Truck;Automotive;DAX
DBK.DE;Deutsche Bank;Banks & Finance;DAX
DB1.DE;Deutsche Börse;Banks & Finance;DAX
DHL.DE;DHL Group;Transport & Logistics;DAX
DTE.DE;Deutsche Telekom;Telecom;DAX,TecDAX
EOAN.DE;E.ON;Utilities & Energy;DAX
FRE.DE;Fresenius;Pharma & Healthcare;DAX
FME.DE;Fresenius Medical Care;Pharma & Healthcare;DAX
G1A.DE;GEA Group;Industrials;DAX
HNR1.DE;Hannover Rück;Insurance;DAX
HEI.DE;Heidelberg Materials;Construction & Materials;DAX
HEN3.DE;Henkel;Consumer;DAX
IFX.DE;Infineon;Technology;DAX,TecDAX
MBG.DE;Mercedes-Benz Group;Automotive;DAX
MRK.DE;Merck KGaA;Pharma & Healthcare;DAX
MTX.DE;MTU Aero Engines;Aerospace & Defence;DAX
MUV2.DE;Munich Re;Insurance;DAX
PAH3.DE;Porsche SE;Automotive;DAX
QIA.DE;Qiagen;Pharma & Healthcare;DAX,TecDAX
RHM.DE;Rheinmetall;Aerospace & Defence;DAX
RWE.DE;RWE;Utilities & Energy;DAX
SAP.DE;SAP;Technology;DAX,TecDAX
G24.DE;Scout24;Internet & E-Commerce;DAX
SIE.DE;Siemens;Industrials;DAX
ENR.DE;Siemens Energy;Utilities & Energy;DAX
SHL.DE;Siemens Healthineers;Pharma & Healthcare;DAX,TecDAX
SY1.DE;Symrise;Chemicals;DAX
VOW3.DE;Volkswagen (Vz.);Automotive;DAX
VNA.DE;Vonovia;Real Estate;DAX
ZAL.DE;Zalando;Internet & E-Commerce;DAX
AIXA.DE;Aixtron;Technology;MDAX,TecDAX
AT1.DE;Aroundtown;Real Estate;MDAX
AMV0.DE;Aumovio;Automotive;MDAX
NDA.DE;Aurubis;Materials & Mining;MDAX
AG1.DE;Auto1 Group;Internet & E-Commerce;MDAX
BC8.DE;Bechtle;Technology;MDAX,TecDAX
GBF.DE;Bilfinger;Industrials;MDAX
EVD.DE;CTS Eventim;Media & Leisure;MDAX
DHER.DE;Delivery Hero;Internet & E-Commerce;MDAX
LHA.DE;Lufthansa;Transport & Logistics;MDAX
DEZ.DE;Deutz;Industrials;MDAX
DWS.DE;DWS Group;Banks & Finance;MDAX
ELG.DE;Elmos Semiconductor;Technology;MDAX,TecDAX
EVK.DE;Evonik;Chemicals;MDAX
FTK.DE;flatexDEGIRO;Banks & Finance;MDAX
FRA.DE;Fraport;Transport & Logistics;MDAX
FNTN.DE;Freenet;Telecom;MDAX,TecDAX
FPE3.DE;Fuchs (Vz.);Chemicals;MDAX
HLE.DE;Hella;Automotive;MDAX
HAG.DE;Hensoldt;Aerospace & Defence;MDAX,TecDAX
IOS.DE;Ionos Group;Technology;MDAX,TecDAX
JEN.DE;Jenoptik;Technology;MDAX,TecDAX
SDF.DE;K+S;Chemicals;MDAX
KGX.DE;Kion Group;Industrials;MDAX
KBX.DE;Knorr-Bremse;Industrials;MDAX
KRN.DE;Krones;Industrials;MDAX
LXS.DE;Lanxess;Chemicals;MDAX
LEG.DE;LEG Immobilien;Real Estate;MDAX
NEM.DE;Nemetschek;Technology;MDAX,TecDAX
NDX1.DE;Nordex;Utilities & Energy;MDAX,TecDAX
P911.DE;Porsche AG;Automotive;MDAX
PUM.DE;Puma;Consumer;MDAX
RAA.DE;Rational;Industrials;MDAX
R3NK.DE;Renk Group;Aerospace & Defence;MDAX
RRTL.DE;RTL Group;Media & Leisure;MDAX
SZG.DE;Salzgitter;Materials & Mining;MDAX
SRT3.DE;Sartorius (Vz.);Pharma & Healthcare;MDAX,TecDAX
SHA0.DE;Schaeffler;Automotive;MDAX
WAF.DE;Siltronic;Technology;MDAX,TecDAX
SAX.DE;Ströer;Media & Leisure;MDAX
SMHN.DE;Süss MicroTec;Technology;MDAX,TecDAX
TEG.DE;TAG Immobilien;Real Estate;MDAX
TLX.DE;Talanx;Insurance;MDAX
TKA.DE;Thyssenkrupp;Materials & Mining;MDAX
TKMS.DE;TKMS;Aerospace & Defence;MDAX
8TRA.DE;Traton;Automotive;MDAX
TUI1.DE;TUI;Media & Leisure;MDAX
UTDI.DE;United Internet;Telecom;MDAX,TecDAX
WCH.DE;Wacker Chemie;Chemicals;MDAX
1U1.DE;1&1;Telecom;SDAX
ADV.DE;Adtran Networks;Technology;SDAX
ACT.DE;AlzChem;Chemicals;SDAX
AOF.DE;Atoss Software;Technology;SDAX,TecDAX
BSL.DE;Basler;Technology;SDAX
BFSA.DE;Befesa;Industrials;SDAX
COK.DE;Cancom;Technology;SDAX
AFX.DE;Carl Zeiss Meditec;Pharma & Healthcare;SDAX,TecDAX
CWC.DE;Cewe;Consumer;SDAX
DMP.DE;Dermapharm;Pharma & Healthcare;SDAX
DBAN.DE;Deutsche Beteiligungs AG;Banks & Finance;SDAX
DEQ.DE;Deutsche EuroShop;Real Estate;SDAX
PBB.DE;Deutsche Pfandbriefbank;Banks & Finance;SDAX
DOU.DE;Douglas;Consumer;SDAX
DRW3.DE;Drägerwerk (Vz.);Pharma & Healthcare;SDAX,TecDAX
DUE.DE;Dürr;Industrials;SDAX
EUZ.DE;Eckert & Ziegler;Pharma & Healthcare;SDAX,TecDAX
EIN.DE;Einhell;Consumer;SDAX
EKT.DE;Energiekontor;Utilities & Energy;SDAX
EVT.DE;Evotec;Pharma & Healthcare;SDAX,TecDAX
FIE.DE;Fielmann;Consumer;SDAX
VH2.DE;Friedrich Vorwerk;Utilities & Energy;SDAX
GFT.DE;GFT Technologies;Technology;SDAX
GYC.DE;Grand City Properties;Real Estate;SDAX
GLJ.DE;Grenke;Banks & Finance;SDAX
HABA.DE;Hamborner REIT;Real Estate;SDAX
HDD.DE;Heidelberger Druck;Industrials;SDAX
HFG.DE;HelloFresh;Consumer;SDAX
HBH.DE;Hornbach Holding;Consumer;SDAX
BOSS.DE;Hugo Boss;Consumer;SDAX
HYQ.DE;Hypoport;Banks & Finance;SDAX
INH.DE;Indus Holding;Industrials;SDAX
IXX.DE;init innovation;Technology;SDAX
JST.DE;Jost Werke;Automotive;SDAX
JUN3.DE;Jungheinrich (Vz.);Industrials;SDAX
KTN.DE;Kontron;Technology;SDAX,TecDAX
KSB3.DE;KSB (Vz.);Industrials;SDAX
KWS.DE;KWS Saat;Consumer;SDAX
LPK.DE;LPKF Laser;Technology;SDAX
MBB.DE;MBB;Industrials;SDAX
ILM1.DE;Medios;Pharma & Healthcare;SDAX
MLP.DE;MLP;Banks & Finance;SDAX
MUX.DE;Mutares;Banks & Finance;SDAX
NOEJ.DE;Norma Group;Industrials;SDAX
OHB.DE;OHB;Aerospace & Defence;SDAX,TecDAX
OBCK.DE;Ottobock;Pharma & Healthcare;SDAX,TecDAX
PAT.DE;Patrizia;Real Estate;SDAX
PNE3.DE;PNE;Utilities & Energy;SDAX
PCZ.DE;ProCredit;Banks & Finance;SDAX
TPE.DE;PVA TePla;Technology;SDAX,TecDAX
RDC.DE;Redcare Pharmacy;Internet & E-Commerce;SDAX
SFQ.DE;SAF-Holland;Automotive;SDAX
1SXP.DE;Schott Pharma;Pharma & Healthcare;SDAX
YSN.DE;Secunet;Technology;SDAX
F3C.DE;SFC Energy;Utilities & Energy;SDAX
SGL.DE;SGL Carbon;Chemicals;SDAX
SLYG.DE;Shelly Group;Technology;SDAX
SIX2.DE;Sixt;Transport & Logistics;SDAX
S92.DE;SMA Solar;Utilities & Energy;SDAX,TecDAX
SPG.DE;Springer Nature;Media & Leisure;SDAX
STM.DE;Stabilus;Automotive;SDAX
STO3.DE;Sto (Vz.);Construction & Materials;SDAX
SZU.DE;Südzucker;Consumer;SDAX
TMV.DE;TeamViewer;Technology;SDAX,TecDAX
TNIE.DE;Tonies;Consumer;SDAX
VBK.DE;Verbio;Utilities & Energy;SDAX,TecDAX
VOS.DE;Vossloh;Industrials;SDAX
WAC.DE;Wacker Neuson;Industrials;SDAX
"""

INDEX_SYMBOLS = {
    "DAX": "^GDAXI",
    "MDAX": "^MDAXI",
    "SDAX": "^SDAXI",
    "TecDAX": "^TECDAX",
}
INDEXES = list(INDEX_SYMBOLS)


def load_universe() -> pd.DataFrame:
    """Return the curated universe: symbol, name, sector, indices (list), plus one bool column per index."""
    rows = []
    for line in _RAW.strip().splitlines():
        symbol, name, sector, indices = (x.strip() for x in line.split(";"))
        rows.append({"symbol": symbol, "name": name, "sector": sector, "indices": indices})
    df = pd.DataFrame(rows).drop_duplicates("symbol").set_index("symbol")
    for idx in INDEXES:
        df[idx] = df["indices"].str.split(",").apply(lambda xs, i=idx: i in xs)
    return df


def refresh_dax(timeout: float = 10) -> list[str]:
    """Current DAX 40 symbols from Wikipedia (Xetra suffix). Returns [] when the page can't be read."""
    url = "https://en.wikipedia.org/wiki/DAX"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 TradeTiger/1.0"})
    try:
        html = urllib.request.urlopen(req, timeout=timeout).read().decode()
        tables = [t for t in pd.read_html(io.StringIO(html)) if "Ticker" in t.columns]
        if not tables:
            return []
        # Airbus is listed as AIR.PA there; use the Xetra line so every price is in EUR.
        return [t.split(".")[0] + ".DE" for t in tables[0]["Ticker"].astype(str)]
    except Exception:
        return []

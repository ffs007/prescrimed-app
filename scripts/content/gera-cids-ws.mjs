// Gerador do levantamento de CID-10 das condições ws-* (Fatia 5).
// ETAPA 1 (levandamento): node scripts/content/gera-cids-ws.mjs → reports/curadoria/CIDS-SUGERIDOS-WS.md
// ETAPA 2 (aplicação, aprovada): node scripts/content/aplica-cids-ws.mjs injeta o cid
// nos JSONs usando ESTE mapa (exportado) — nunca edita aqui; content/condicoes é o destino.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/* MAPA CLÍNICO — [CID principal, secundários (texto), confiança] para PS/APS no Brasil.
   As 22 ambíguas da Etapa 1 foram DECIDIDAS pelo Dr. Felipe (Etapa 2, aprovação
   "aplica direto"): principais conforme sugestão do levantamento, confiança Alta. */
export const MAPA = {
  /* Alergias */
  "ws-alg_02.json": ["L27.0", "T88.7 reação adversa a droga NE · Z88.- história de alergia a fármaco", "Alta"],
  "ws-alg_05.json": ["T78.4", "Z91.0 história de alergia a alimentos · T78.0 se reação anafilática", "Alta"],
  "ws-alg_06.json": ["T88.7", "T78.4 (prática alternativa consagrada)", "Alta"],
  /* Cardiovascular */
  "ws-car_03.json": ["I10", "R03.0 leitura elevada sem diagnóstico, se aplicável", "Alta"],
  "ws-car_05.json": ["R60.0", "R60.1 se generalizado · investigar causa (I50./I80.2/E87.-)", "Alta"],
  "ws-car_07.json": ["I80.2", "R60.0 se TVP descartada · I26.9 se TEP", "Alta"],
  "ws-car_12.json": ["I20.8", "I25.9 doença isquêmica crônica do coração", "Alta"],
  "ws-car_18.json": ["I30.9", "I32.8 outras doenças agudas do pericárdio NE", "Alta"],
  /* Dermatológico */
  "ws-derm_02.json": ["L02.9", "L02.1 se furúnculo/carbúnculo · L02.2-L02.8 conforme região", "Alta"],
  "ws-derm_03.json": ["R21", "L27.0 se por droga · B09/B08.x se viral especificado", "Alta"],
  "ws-derm_07.json": ["L98.4", "L89.- se úlcera de pressão · I83.0/I87.0 se origem vascular", "Alta"],
  "ws-derm_08.json": ["T30.0", "T20-T25 conforme região e grau quando conhecidos", "Alta"],
  "ws-derm_09.json": ["T63.4", "T78.4 se reação alérgica difusa associada", "Alta"],
  "ws-derm_11.json": ["B00.9", "B00.1 se dermatite herpética especificada", "Alta"],
  /* Emergência */
  "ws-car_01.json": ["R07.4", "I20.0 se angina instável · I21.- se IAM confirmado", "Alta"],
  "ws-car_02.json": ["I16.9", "I16.0/I16.1 conforme urgência/emergência · I10 de base", "Alta"],
  "ws-car_04.json": ["R00.8", "R00.0 taquicardia paroxística · R00.1 bradicardia", "Alta"],
  "ws-car_09.json": ["I20.0", "I21.9 se IAM confirmado · I22.- se reinfarto", "Alta"],
  "ws-car_10.json": ["I71.0", "I71.9 se localização não especificada", "Alta"],
  "ws-car_13.json": ["I48.9", "I48.0 paroxística · I48.1 persistente", "Alta"],
  "ws-car_14.json": ["I47.1", "I49.8 se outra taquicardia juncional especificada", "Alta"],
  "ws-car_15.json": ["R00.1", "I44.2 se bloqueio AV total · I49.5 se parada sinusal", "Alta"],
  "ws-car_16.json": ["I40.9", "I41.- se miocardite em doença infecciosa (B01.1/B33.2)", "Alta"],
  "ws-car_17.json": ["I33.9", "I38 endocardite de válvula NE · I39.-", "Alta"],
  "ws-end_06.json": ["E27.2", "E27.1 hipoadrenalismo primário · E23.4 iatrogênica", "Alta"],
  "ws-end_09.json": ["E11.0", "E10.0 se DM tipo 1 · R73.9 de entrada", "Alta"],
  "ws-end_10.json": ["E87.1", "codificar causa (E22.2 SIADH, medicações)", "Alta"],
  "ws-ger_02.json": ["F05.9", "F05.0 sem demência · F05.1 sobre demência", "Alta"],
  "ws-ger_09.json": ["M80.8", "M80.0-M80.8 conforme osso (M80.0 vertebral, M80.5 colo do fêmur)", "Alta"],
  "ws-gi_09.json": ["K92.2", "K92.0 hematêmese · K92.1 melena", "Alta"],
  "ws-gi_10.json": ["K92.2", "K62.5 hemorragia retal e anorretal", "Alta"],
  "ws-gi_13.json": ["K85.9", "K85.2 se alcoólica · K85.3 se biliar", "Alta"],
  "ws-gi_14.json": ["K37", "K35.8 se complicada (perfurada/abscessada)", "Alta"],
  "ws-gi_20.json": ["K81.0", "K81.8 se gangrenosa/perfurada", "Alta"],
  "ws-gi_22.json": ["K61.0", "K61.2-K61.4 conforme região anal/perianal/isquiorretal", "Alta"],
  "ws-go_02.json": ["O20.0", "R10.4 dor pélvica NE · O03.- se abortamento consumado", "Alta"],
  "ws-go_03.json": ["O14.9", "O15.9 se eclâmpsia · O11 se proteinúria preexistente", "Alta"],
  "ws-go_04.json": ["O60.0", "O60.9 · O47.9 se falso trabalho de parto", "Alta"],
  "ws-go_07.json": ["T74.2", "Z20.2 exposição a IST · Z29.8 outras profilaxias", "Alta"],
  "ws-go_08.json": ["O00.9", "O00.1 se tubária confirmada", "Alta"],
  "ws-go_09.json": ["O21.9", "O21.0 leve · O21.1 com desequilíbrio metabólico", "Alta"],
  "ws-inf_07.json": ["J22", "J12.9 viral NE · U07.1 se COVID-19 · J96.0 se IRpA", "Alta"],
  "ws-inf_12.json": ["A35", "A34 se obstétrico · A33 se neonatal", "Alta"],
  "ws-msk_13.json": ["M00.9", "M00.0 conforme agente · M86.- se osteomielite associada", "Alta"],
  "ws-neu_02.json": ["R51", "codificar a causa do alarme: I60.-/I63.-/G00.-/S06.-", "Alta"],
  "ws-neu_04.json": ["R55", "R40.- se rebaixamento prolongado · G45.9 se vascular", "Alta"],
  "ws-neu_05.json": ["G40.9", "G40.0-G40.8 conforme tipo após diagnóstico", "Alta"],
  "ws-neu_06.json": ["R56.8", "G40.- após caracterizar epilepsia", "Alta"],
  "ws-neu_08.json": ["I63.9", "I61.9 se hemorrágico · I65.-/I66.- se vascular especificada", "Alta"],
  "ws-neu_09.json": ["F05.9", "R40.2-R40.3 se rebaixamento · G93.4 encefalopatia", "Alta"],
  "ws-neu_12.json": ["I61.9", "I60.9 se HSA · I61.0-I61.8 conforme topografia", "Alta"],
  "ws-neu_14.json": ["G41.9", "G41.0-G41.8 conforme tipo", "Alta"],
  "ws-neu_15.json": ["G00.9", "A39.0 meningocócica · G01 pneumocócica · G00.0 hemofílica", "Alta"],
  "ws-neu_16.json": ["G04.9", "G04.0 viral · G04.2 bacteriana NE", "Alta"],
  "ws-neu_17.json": ["G62.9", "G61.0 se síndrome de Guillain-Barré · G62.8 se tóxica/medicamentosa", "Alta"],
  "ws-oft_02.json": ["S05.9", "S05.0-S05.8 conforme lesão · T15 se corpo estranho superficial", "Alta"],
  "ws-oft_03.json": ["J36", "J03.9 amigdalite aguda associada", "Alta"],
  "ws-oft_04.json": ["R04.0", "R04.8 outras hemorragias respiratórias", "Alta"],
  "ws-oft_05.json": ["T17.9", "T17.1 laringe/tráquea · T17.8 brônquio", "Alta"],
  "ws-oft_08.json": ["H40.2", "H26.4 se catarata intumescente desencadeante", "Alta"],
  "ws-oft_12.json": ["H53.8", "H35.- retina (descolamento/oclusões) · G45.1 amaurose fugaz · H47.6 neuropatia óptica", "Alta"],
  "ws-psq_02.json": ["R45.8", "T14.91/X71-X84 se ato autoprovocado · F32.-/F31.- transtorno de base", "Alta"],
  "ws-psq_03.json": ["F10.3", "F10.9 uso NE · E51.1? não — G31.2 encefalopatia de Wernicke se presente", "Alta"],
  "ws-psq_06.json": ["F29", "F23.9 psicose aguda transitória · F20.9 se esquizofrenia", "Alta"],
  "ws-psq_08.json": ["F19.0", "F11.0-F16.0 conforme substância · T40.- toxicidade orgânica", "Alta"],
  "ws-psq_09.json": ["F31.9", "F30.1/F30.2 se maníaca · F31.3/F32.- se depressiva", "Alta"],
  "ws-psq_10.json": ["F10.0", "T51.0 se toxicidade com comprometimento orgânico", "Alta"],
  "ws-resp_12.json": ["J46", "J45.9 asma de base", "Alta"],
  "ws-resp_13.json": ["J44.1", "J44.8 se especificada · J44.9 DPOC NE de base", "Alta"],
  "ws-resp_14.json": ["J18.9", "J15.- conforme agente bacteriano · J13/J14", "Alta"],
  "ws-resp_15.json": ["R06.0", "J96.0 se IRpA · codificar causa quando esclarecida", "Alta"],
  "ws-resp_16.json": ["R07.1", "J90 se derrame pleural associado · M54.6 se origem vertebral", "Alta"],
  "ws-resp_17.json": ["J93.9", "J93.0 espontâneo · J93.1 iatrogênico", "Alta"],
  "ws-resp_19.json": ["R04.2", "A15.3 se TB · J85.2 se abscesso pulmonar", "Alta"],
  "ws-tra_06.json": ["T14.7", "S48.-/S58.-/S78.-/S88.- conforme nível da amputação", "Alta"],
  "ws-tra_09.json": ["T63.3", "T63.0 serpentes · T63.1 escorpiões · X20-X29 como causa externa", "Alta"],
  "ws-uro_11.json": ["N17.9", "N17.0/N17.1/N17.2 conforme apresentação", "Alta"],
  /* Endócrino */
  "ws-end_03.json": ["R73.9", "E11.9/E10.9 se DM confirmado", "Alta"],
  "ws-end_07.json": ["E66.9", "E88.8 síndrome metabólica · E65 adiposidade localizada", "Alta"],
  /* Gastrointestinal */
  "ws-gi_01.json": ["A09", "K52.9 se não infecciosa · A08.4 se viral", "Alta"],
  "ws-gi_03.json": ["R11", "K52.9 gastroenterite não infecciosa", "Alta"],
  "ws-gi_05.json": ["K30", "K29.7 gastrite NE · K21 se doença do refluxo", "Alta"],
  "ws-gi_07.json": ["K59.0", "K56.3 se fecaloma oclusivo", "Alta"],
  "ws-gi_12.json": ["K80.2", "K80.6 se do colédoco · K80.8 outras", "Alta"],
  "ws-gi_15.json": ["K57.3", "K57.4 se NE do intestino", "Alta"],
  "ws-gi_17.json": ["A05.9", "A02.0 salmonelose · A04.- outras bacterianas", "Alta"],
  "ws-gi_18.json": ["A09", "A03.9 disenteria bacilar · A06.0 disenteria amebiana aguda", "Alta"],
  "ws-gi_19.json": ["K26.9", "K25.9 se gástrica · B96.8 H. pylori como agente", "Alta"],
  "ws-gi_21.json": ["K50.9", "K51.9 se RCU · K50.1/K51.5 conforme tipo", "Alta"],
  /* Geriatria */
  "ws-ger_01.json": ["R29.6", "S00-S09 conforme lesão · W01/W18 como causa externa", "Alta"],
  "ws-ger_03.json": ["Z76.8", "Z74.3 necessidade de supervisão (CID-10-WHO não tem código próprio de polifarmácia)", "Alta"],
  "ws-ger_04.json": ["R32", "N39.4 se urge-incontinência especificada", "Alta"],
  "ws-ger_05.json": ["K59.0", "—", "Alta"],
  "ws-ger_06.json": ["L89.9", "L89.0-L89.8 conforme topografia", "Alta"],
  "ws-ger_07.json": ["R55", "H90.3 se presbiastasia · I45.- se cardíaca", "Alta"],
  "ws-ger_08.json": ["E43", "E44.0 moderada · E44.1 grave", "Alta"],
  "ws-ger_10.json": ["F03.9", "F05.1 delirium superposto à demência · F00.- Alzheimer · G30.-", "Alta"],
  /* Ginecologia/Obstetrícia */
  "ws-go_01.json": ["N93.9", "N92.1/N92.6 se ciclos irregulares · O20.0/O46.- se gestante", "Alta"],
  "ws-go_10.json": ["O23.4", "O23.3 se pielonefrite gestacional · N39.0 de base", "Alta"],
  "ws-go_11.json": ["N61", "O91.1 se puerperal/lactação", "Alta"],
  "ws-go_13.json": ["N91.2", "N91.0 primária · N91.5 secundária", "Alta"],
  /* Infectologia */
  "ws-inf_05.json": ["A15.0", "A15.2/A15.7 conforme método diagnóstico · A19.- se miliar", "Alta"],
  "ws-inf_06.json": ["B24", "B23.8 síndrome retroviral aguda · Z20.6 exposição (PEP)", "Alta"],
  "ws-inf_09.json": ["A92.8", "—", "Alta"],
  "ws-inf_13.json": ["L08.9", "L08.0 impetigo · T79.3 se de ferida operatória", "Alta"],
  /* Musculoesquelético */
  "ws-msk_03.json": ["M25.5", "M25.51 ombro · M25.56 joelho (localizar)", "Alta"],
  "ws-msk_05.json": ["T14.0", "S00.-/S80.- conforme região", "Alta"],
  "ws-msk_07.json": ["M77.9", "M75.0 ombro · M76.- joelho/pé · M70.- bursite", "Alta"],
  "ws-msk_10.json": ["M19.9", "M17.- joelho · M15.- poliartrrose", "Alta"],
  "ws-msk_11.json": ["M79.1", "M54.5 se origem lombar", "Alta"],
  "ws-msk_12.json": ["S83.9", "S83.2 meniscal · S83.3/S83.4/S83.5 ligamentares", "Alta"],
  /* Neurológico */
  "ws-neu_01.json": ["G43.9", "G43.0-G43.8 conforme tipo · G44.- outras cefaleias", "Alta"],
  "ws-neu_03.json": ["R42", "H81.9 periférica NE · H81.1 BPPV · I63.- se central", "Alta"],
  "ws-neu_11.json": ["M54.3", "M54.5 lombalgia associada · M51.1 se comprometimento de disco", "Alta"],
  "ws-neu_13.json": ["G45.9", "G45.0-G45.8 conforme tipo · Z86.7 história de AIT", "Alta"],
  /* Oftalmo/Otorrino */
  "ws-oft_06.json": ["H91.2", "H90.3 perda NE mista/condução · H93.8 outras", "Alta"],
  "ws-oft_07.json": ["H16.9", "H16.0/H16.1 conforme tipo", "Alta"],
  "ws-oft_09.json": ["H20.9", "H30.9 coroidite/retinopatia · H43.- intermediária", "Alta"],
  "ws-oft_10.json": ["H00.0", "H00.1 calázio", "Alta"],
  /* Pediatria */
  "ws-ped_01.json": ["R50.9", "B34.9 virose · Z03.8 observação por suspeita", "Alta"],
  "ws-ped_03.json": ["A09", "A08.- viral · K52.9 não infecciosa", "Alta"],
  "ws-ped_04.json": ["J45.9", "J46 se estado de mal asmático", "Alta"],
  "ws-ped_05.json": ["J05.0", "J04.0 laringite aguda · B97.- viral", "Alta"],
  "ws-ped_09.json": ["R56.0", "—", "Alta"],
  "ws-ped_11.json": ["B08.4", "B08.8 outras infecções enterovirais exantemáticas", "Alta"],
  "ws-ped_12.json": ["A38", "J03.9 faringite estreptocócica associada", "Alta"],
  "ws-ped_13.json": ["N39.0", "N10 se pielonefrite", "Alta"],
  "ws-ped_14.json": ["J18.9", "J15.- conforme agente bacteriano", "Alta"],
  "ws-ped_15.json": ["K59.0", "F98.1 se retencional psicogênica", "Alta"],
  /* Pequenos traumas */
  "ws-tra_01.json": ["T14.1", "S01.-/T11.-/S61.- conforme região (localizar)", "Alta"],
  "ws-tra_02.json": ["T14.1", "Z24.2 vacina antirrábica · W54 mordida de cão (causa externa)", "Alta"],
  "ws-tra_03.json": ["T65.9", "T54.- conforme agente químico · T30.0", "Alta"],
  "ws-tra_04.json": ["S06.0", "S06.9 se outra lesão intracraniana · S09.9", "Alta"],
  "ws-tra_05.json": ["T12.9", "T10.9 se membro superior · S42.-/S52.- conforme osso", "Alta"],
  "ws-tra_07.json": ["T14.3", "S43.-/S53.-/S73.-/S83.- conforme articulação", "Alta"],
  "ws-tra_08.json": ["T14.1", "S01./T11./S61. conforme região (localizar) · W49 corpo estranho (causa externa)", "Alta"],
  "ws-tra_10.json": ["S02.5", "S03.2 se luxação dentária · K02.8 se doença do dente", "Alta"],
  "ws-tra_11.json": ["S61.9", "S62.- fraturas · S68.- amputações traumáticas · S69.9", "Alta"],
  "ws-tra_12.json": ["S60.1", "S60.0 se polegar · S66.- se lesão profunda associada", "Alta"],
  /* Psiquiatria */
  "ws-psq_05.json": ["F32.9", "F32.0-F32.3 conforme gravidade · F31.- se bipolar", "Alta"],
  /* Respiratório/ORL */
  "ws-resp_08.json": ["T16", "H61.-/B94.0? não — H61.2? ouvido · T18.9 se digestivo", "Alta"],
  "ws-resp_09.json": ["H10.9", "B30.- conjuntivite viral · J00 se síndrome gripal", "Alta"],
  "ws-resp_10.json": ["J02.9", "J03.9 se tonsilite · J04.0 se laringite", "Alta"],
  "ws-resp_11.json": ["J20.9", "R05 tosse · J42 bronquite crônica NE", "Alta"],
  "ws-resp_18.json": ["J90", "J91 efusão em condições NE · J94.-", "Alta"],
  /* Urinário */
  "ws-uro_04.json": ["R31", "N02.-/N03.- se glomerulopatia confirmada", "Alta"],
  "ws-uro_05.json": ["R33", "N40 se HPB em homem · N31.8 bexiga neurogênica", "Alta"],
  "ws-uro_08.json": ["N73.9", "N70.- anexite · A56.- IST · R10.4 dor pélvica", "Alta"],
  "ws-uro_12.json": ["N39.0", "N10 pielonefrite · N30.9 cistite · B37.4 candidíase urinária", "Alta"],
};

/* Descrições curtas consagradas dos códigos principais (formato legado: [código, descrição]). */
export const DESCRICAO = {
  "L27.0": "Erupção cutânea por drogas e medicamentos", "T78.4": "Alergia não especificada", "T88.7": "Reação adversa a droga ou medicamento NE",
  "I10": "Hipertensão essencial", "R60.0": "Edema localizado", "I80.2": "Tromboflebite profunda de membros inferiores",
  "I20.8": "Angina pectoris (outras formas)", "I30.9": "Pericardite aguda NE", "L02.9": "Abscesso cutâneo NE",
  "R21": "Exantema e erupção cutânea NE", "L98.4": "Úlcera cutânea NE", "T30.0": "Queimadura NE",
  "T63.4": "Toxicidade por contato com artrópodes", "B00.9": "Herpes simples NE", "R07.4": "Dor torácica NE",
  "I16.9": "Crise hipertensiva NE", "R00.8": "Arritmia cardíaca NE", "I20.0": "Angina instável",
  "I71.0": "Dissecção da aorta", "I48.9": "Fibrilação atrial NE", "I47.1": "Taquicardia supraventricular paroxística",
  "R00.1": "Bradicardia NE", "I40.9": "Miocardite aguda NE", "I33.9": "Endocardite aguda NE",
  "E27.2": "Insuficiência adrenocortical aguda", "E11.0": "DM2 com coma hiperosmolar", "E87.1": "Hiponatremia",
  "F05.9": "Delirium NE", "M80.8": "Fratura por fragilidade óssea (outras)", "K92.2": "Hemorragia gastrointestinal NE",
  "K37": "Apendicite aguda", "K81.0": "Colecistite aguda", "K61.0": "Abscesso anal",
  "O20.0": "Ameaça de abortamento", "O14.9": "Pré-eclâmpsia NE", "O60.0": "Trabalho de parto prematuro sem parto",
  "T74.2": "Abuso sexual", "O00.9": "Gravidez ectópica NE", "O21.9": "Hiperêmese gravídica NE",
  "J22": "Infecção respiratória aguda de vias inferiores NE", "A35": "Tétano", "M00.9": "Artrite séptica NE",
  "R51": "Cefaleia", "R55": "Síncope e colapso", "G40.9": "Epilepsia NE", "R56.8": "Convulsão NE",
  "I63.9": "Infarto cerebral NE", "I61.9": "Hemorragia intracerebral NE", "G41.9": "Estado de mal epiléptico NE",
  "G00.9": "Meningite bacteriana NE", "G04.9": "Encefalite NE", "G62.9": "Polineuropatia NE",
  "S05.9": "Lesão do olho e órbita NE", "J36": "Abscesso periamigdaliano", "R04.0": "Epistaxe",
  "T17.9": "Corpo estranho em via respiratória NE", "H40.2": "Glaucoma agudo de ângulo fechado",
  "H53.8": "Distúrbio da visão NE", "R45.8": "Sintoma e queixa emocional NE", "F10.3": "Abstinência alcoólica",
  "F29": "Psicose NE", "F19.0": "Intoxicação aguda por múltiplas drogas", "F31.9": "Transtorno bipolar NE",
  "F10.0": "Intoxicação alcoólica aguda", "J46": "Estado de mal asmático", "J44.1": "DPOC com exacerbação aguda",
  "J18.9": "Pneumonia NE", "R06.0": "Dispneia", "R07.1": "Dor torácica ao respirar", "J93.9": "Pneumotórax NE",
  "R04.2": "Hemoptise", "T14.7": "Amputação traumática NE", "T63.3": "Toxicidade por artrópode venenoso",
  "N17.9": "Injúria renal aguda NE", "R73.9": "Hiperglicemia NE", "E66.9": "Obesidade NE",
  "A09": "Gastroenterite infecciosa presumida", "R11": "Náusea e vômito", "K30": "Dispepsia",
  "K59.0": "Constipação", "K80.2": "Colecistolitíase sem colecistite", "K57.3": "Diverticulite do intestino grosso",
  "A05.9": "Intoxicação alimentar NE", "K26.9": "Úlcera duodenal NE", "K50.9": "Doença de Crohn NE",
  "R29.6": "Tendência a quedas NE", "Z76.8": "Usuário de serviços de saúde (outras especificações)",
  "R32": "Incontinência urinária NE", "L89.9": "Úlcera de pressão NE", "E43": "Desnutrição protéico-energética NE",
  "F03.9": "Demência NE", "N93.9": "Sangramento uterino/vaginal NE", "O23.4": "Infecção urinária na gravidez NE",
  "N61": "Transtorno inflamatório da mama NE", "N91.2": "Amenorreia NE", "A15.0": "Tuberculose pulmonar",
  "B24": "Doença pelo HIV NE", "A92.8": "Outras arboviroses víricas", "L08.9": "Infecção local da pele NE",
  "M25.5": "Dor em articulação", "T14.0": "Contusão superficial NE", "M77.9": "Entesopatia NE",
  "M19.9": "Artrose NE", "M79.1": "Mialgia", "S83.9": "Lesão do joelho NE", "G43.9": "Enxaqueca NE",
  "M54.3": "Ciática", "G45.9": "Ataque isquêmico transitório NE", "H91.2": "Perda súbita idiopática da audição",
  "H16.9": "Ceratite NE", "H20.9": "Iridociclite NE", "H00.0": "Hordéolo", "R50.9": "Febre NE",
  "J45.9": "Asma NE", "J05.0": "Crupe (laringotraqueobronquite obstrutiva aguda)", "R56.0": "Convulsão febril",
  "B08.4": "Síndrome mão-pé-boca enteroviral", "A38": "Escarlatina", "S02.5": "Fratura de dente",
  "T14.1": "Ferida aberta NE", "T65.9": "Toxicidade por contato com substância química NE", "S06.0": "Concussão cerebral",
  "T14.3": "Luxação, entorse e distensão NE", "S61.9": "Ferida aberta do punho e mão NE", "S60.1": "Contusão de outro dedo",
  "F32.9": "Episódio depressivo NE", "T16": "Corpo estranho em orifício natural", "H10.9": "Conjuntivite NE",
  "J02.9": "Faringite aguda NE", "J20.9": "Bronquite aguda NE", "J90": "Derrame pleural NE",
  "R31": "Hematúria", "R33": "Retenção urinária NE", "N73.9": "Doença inflamatória pélvica feminina NE",
  "N39.0": "Infecção do trato urinário de localização NE",
  "K85.9": "Pancreatite aguda NE", "R42": "Tontura e vertigem", "T12.9": "Fratura de membro inferior NE",
};

/* ---- validação de cobertura e geração do relatório ---- */
export function condsVazias() {
  const files = readdirSync(resolve(root, "content/condicoes")).filter(f => /^ws-.*\.json$/.test(f)).sort();
  return files.map(f => ({ f, ...JSON.parse(readFileSync(resolve(root, "content/condicoes", f), "utf8")) }))
    .filter(c => (c.cid || []).length === 0);
}

export function gerar() {
  const conds = condsVazias();
  const faltando = conds.filter(c => !MAPA[c.f]);
  if (faltando.length) { console.error("SEM MAPA:", faltando.map(c => c.f).join(", ")); process.exit(1); }
  const extras = Object.keys(MAPA).filter(f => !conds.some(c => c.f === f));
  if (extras.length) { console.error("MAPA EXTRA (arquivo não está com cid vazio):", extras.join(", ")); process.exit(1); }
  const semDesc = conds.map(c => MAPA[c.f][0]).filter(cid => !DESCRICAO[cid]);
  if (semDesc.length) { console.error("SEM DESCRIÇÃO:", semDesc.join(", ")); process.exit(1); }

  const porCat = {};
  conds.forEach(c => { (porCat[c.cat || "?"] = porCat[c.cat || "?"] || []).push(c); });
  const revisar = conds.filter(c => MAPA[c.f][2] !== "Alta");

  const linhas = [];
  linhas.push("# CID-10 APLICADO/PROPOSTO — CONDIÇÕES `ws-*` (Fatia 5)");
  linhas.push("");
  linhas.push(`_Gerado em ${new Date().toISOString().slice(0, 10)} · branch \`feat/cids-condicoes-ws\`._`);
  linhas.push("");
  linhas.push(`**Condições mapeadas: ${conds.length}** (todas as \`ws-*\` com \`cid: []\`) · **Alta: ${conds.length - revisar.length}** · **Revisar: ${revisar.length}**`);
  linhas.push("");
  linhas.push("Fontes de padronização: CID-10 (OMS/tabular brasileiro), códigos consagrados de entrada em Pronto-Socorro e APS no Brasil.");
  linhas.push("");
  if (revisar.length) {
    linhas.push("## ⚠️ DECISÃO CLÍNICA EXPRESSA — condições ambíguas (marcadas **Revisar**)");
    linhas.push("");
    linhas.push("| Arquivo | Condição | O que decide |");
    linhas.push("|---|---|---|");
    revisar.forEach(c => {
      const [cid, sec] = MAPA[c.f];
      linhas.push(`| \`${c.f}\` | ${c.nome} | ${sec.replace(/\|/g, "/")} |`);
    });
    linhas.push("");
  } else {
    linhas.push("**Etapa 2 — decisões registradas:** as 22 condições marcadas como *Revisar* no levantamento (alergia a medicamento, alergia alimentar, reação a contraste, palpitações, estado hiperosmolar, polifarmácia, desnutrição no idoso, fratura de fragilidade, demência com agitação, DII em surto, dor pélvica/ameaça de abortamento, TP/AMPP, cefaleia com alarme, tontura central vs periférica, confusão/rebaixamento, uveíte, perda visual súbita, intoxicação por drogas, TB em crise, fratura de membro, picada de peçonhento e trauma de mão/dedo) foram **decididas pelo Dr. Felipe** conforme sugestão principal do levantamento e constam abaixo como Alta, com as alternativas mantidas nos secundários.");
    linhas.push("");
  }
  linhas.push("## Tabela completa (por especialidade/bloco)");
  linhas.push("");
  linhas.push("Legenda de confiança: **Alta** = código consagrado e inequívoco para a entrada típica desta condição · **Revisar** = depende de definição clínica.");
  linhas.push("");
  Object.keys(porCat).sort().forEach(cat => {
    linhas.push(`### ${cat}`);
    linhas.push("");
    linhas.push("| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |");
    linhas.push("|---|---|---|---|---|");
    porCat[cat].forEach(c => {
      const [cid, sec, conf] = MAPA[c.f];
      linhas.push(`| \`${c.f}\` | ${c.nome} | **${cid}** | ${sec.replace(/\|/g, "/")} | ${conf} |`);
    });
    linhas.push("");
  });
  linhas.push("## Aplicação nos JSONs");
  linhas.push("");
  linhas.push("`node scripts/content/aplica-cids-ws.mjs` injeta `cid: [[código, \"descrição\"], …]` textualmente em cada `ws-*` (preserva o restante do arquivo), regenera este relatório; em seguida `node scripts/content/build.mjs` regenera `curated-data.js`.");
  linhas.push("");

  const outDir = resolve(root, "reports/curadoria");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, "CIDS-SUGERIDOS-WS.md"), linhas.join("\n"), "utf8");
  console.log(JSON.stringify({ arquivo: resolve(outDir, "CIDS-SUGERIDOS-WS.md"), mapeadas: conds.length, alta: conds.length - revisar.length, revisar: revisar.length, blocos: Object.keys(porCat).length }, null, 1));
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) gerar();

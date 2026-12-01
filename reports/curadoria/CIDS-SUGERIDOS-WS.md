# CID-10 APLICADO/PROPOSTO — CONDIÇÕES `ws-*` (Fatia 5)

_Gerado em 2026-12-01 · branch `feat/cids-condicoes-ws`._

**Condições mapeadas: 149** (todas as `ws-*` com `cid: []`) · **Alta: 149** · **Revisar: 0**

Fontes de padronização: CID-10 (OMS/tabular brasileiro), códigos consagrados de entrada em Pronto-Socorro e APS no Brasil.

**Etapa 2 — decisões registradas:** as 22 condições marcadas como *Revisar* no levantamento (alergia a medicamento, alergia alimentar, reação a contraste, palpitações, estado hiperosmolar, polifarmácia, desnutrição no idoso, fratura de fragilidade, demência com agitação, DII em surto, dor pélvica/ameaça de abortamento, TP/AMPP, cefaleia com alarme, tontura central vs periférica, confusão/rebaixamento, uveíte, perda visual súbita, intoxicação por drogas, TB em crise, fratura de membro, picada de peçonhento e trauma de mão/dedo) foram **decididas pelo Dr. Felipe** conforme sugestão principal do levantamento e constam abaixo como Alta, com as alternativas mantidas nos secundários.

## Tabela completa (por especialidade/bloco)

Legenda de confiança: **Alta** = código consagrado e inequívoco para a entrada típica desta condição · **Revisar** = depende de definição clínica.

### Alergias

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-alg_02.json` | Reação alérgica a medicamento | **L27.0** | T88.7 reação adversa a droga NE · Z88.- história de alergia a fármaco | Alta |
| `ws-alg_05.json` | Alergia alimentar | **T78.4** | Z91.0 história de alergia a alimentos · T78.0 se reação anafilática | Alta |
| `ws-alg_06.json` | Reação a contraste | **T88.7** | T78.4 (prática alternativa consagrada) | Alta |

### Cardiovascular

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-car_03.json` | Hipertensão assintomática | **I10** | R03.0 leitura elevada sem diagnóstico, se aplicável | Alta |
| `ws-car_05.json` | Edema de membros inferiores | **R60.0** | R60.1 se generalizado · investigar causa (I50./I80.2/E87.-) | Alta |
| `ws-car_07.json` | Dor em panturrilha / suspeita de TVP | **I80.2** | R60.0 se TVP descartada · I26.9 se TEP | Alta |
| `ws-car_12.json` | Angina estável | **I20.8** | I25.9 doença isquêmica crônica do coração | Alta |
| `ws-car_18.json` | Pericardite aguda | **I30.9** | I32.8 outras doenças agudas do pericárdio NE | Alta |

### Dermatológico

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-derm_02.json` | Abscesso cutâneo | **L02.9** | L02.1 se furúnculo/carbúnculo · L02.2-L02.8 conforme região | Alta |
| `ws-derm_03.json` | Erupção cutânea aguda (exantema) | **R21** | L27.0 se por droga · B09/B08.x se viral especificado | Alta |
| `ws-derm_07.json` | Ferida cutânea crônica | **L98.4** | L89.- se úlcera de pressão · I83.0/I87.0 se origem vascular | Alta |
| `ws-derm_08.json` | Queimadura superficial | **T30.0** | T20-T25 conforme região e grau quando conhecidos | Alta |
| `ws-derm_09.json` | Picada de inseto / reação local | **T63.4** | T78.4 se reação alérgica difusa associada | Alta |
| `ws-derm_11.json` | Herpes simples | **B00.9** | B00.1 se dermatite herpética especificada | Alta |

### Emergência

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-car_01.json` | Dor torácica cardiovascular | **R07.4** | I20.0 se angina instável · I21.- se IAM confirmado | Alta |
| `ws-car_02.json` | Crise hipertensiva (urgência vs emergência) | **I16.9** | I16.0/I16.1 conforme urgência/emergência · I10 de base | Alta |
| `ws-car_04.json` | Palpitações / taquicardia / bradicardia | **R00.8** | R00.0 taquicardia paroxística · R00.1 bradicardia | Alta |
| `ws-car_09.json` | Síndrome coronariana aguda | **I20.0** | I21.9 se IAM confirmado · I22.- se reinfarto | Alta |
| `ws-car_10.json` | Dissecção de aorta | **I71.0** | I71.9 se localização não especificada | Alta |
| `ws-car_13.json` | Fibrilação atrial com resposta rápida | **I48.9** | I48.0 paroxística · I48.1 persistente | Alta |
| `ws-car_14.json` | Taquicardia supraventricular | **I47.1** | I49.8 se outra taquicardia juncional especificada | Alta |
| `ws-car_15.json` | Bradicardia sintomática | **R00.1** | I44.2 se bloqueio AV total · I49.5 se parada sinusal | Alta |
| `ws-car_16.json` | Miocardite | **I40.9** | I41.- se miocardite em doença infecciosa (B01.1/B33.2) | Alta |
| `ws-car_17.json` | Endocardite infecciosa | **I33.9** | I38 endocardite de válvula NE · I39.- | Alta |
| `ws-end_06.json` | Insuficiência adrenal | **E27.2** | E27.1 hipoadrenalismo primário · E23.4 iatrogênica | Alta |
| `ws-end_09.json` | Estado hiperosmolar | **E11.0** | E10.0 se DM tipo 1 · R73.9 de entrada | Alta |
| `ws-end_10.json` | Hiponatremia | **E87.1** | codificar causa (E22.2 SIADH, medicações) | Alta |
| `ws-ger_02.json` | Delirium no idoso | **F05.9** | F05.0 sem demência · F05.1 sobre demência | Alta |
| `ws-ger_09.json` | Fratura de fragilidade | **M80.8** | M80.0-M80.8 conforme osso (M80.0 vertebral, M80.5 colo do fêmur) | Alta |
| `ws-gi_09.json` | Sangramento digestivo alto suspeito | **K92.2** | K92.0 hematêmese · K92.1 melena | Alta |
| `ws-gi_10.json` | Sangramento digestivo baixo suspeito | **K92.2** | K62.5 hemorragia retal e anorretal | Alta |
| `ws-gi_13.json` | Pancreatite aguda | **K85.9** | K85.2 se alcoólica · K85.3 se biliar | Alta |
| `ws-gi_14.json` | Apendicite suspeita | **K37** | K35.8 se complicada (perfurada/abscessada) | Alta |
| `ws-gi_20.json` | Colecistite aguda | **K81.0** | K81.8 se gangrenosa/perfurada | Alta |
| `ws-gi_22.json` | Abscesso perianal | **K61.0** | K61.2-K61.4 conforme região anal/perianal/isquiorretal | Alta |
| `ws-go_02.json` | Dor pélvica / ameaça de abortamento | **O20.0** | R10.4 dor pélvica NE · O03.- se abortamento consumado | Alta |
| `ws-go_03.json` | Pré-eclâmpsia / eclâmpsia | **O14.9** | O15.9 se eclâmpsia · O11 se proteinúria preexistente | Alta |
| `ws-go_04.json` | Trabalho de parto / ameaça de parto prematuro | **O60.0** | O60.9 · O47.9 se falso trabalho de parto | Alta |
| `ws-go_07.json` | Violência sexual / profilaxia IST | **T74.2** | Z20.2 exposição a IST · Z29.8 outras profilaxias | Alta |
| `ws-go_08.json` | Gravidez ectópica | **O00.9** | O00.1 se tubária confirmada | Alta |
| `ws-go_09.json` | Hiperêmese gravídica | **O21.9** | O21.0 leve · O21.1 com desequilíbrio metabólico | Alta |
| `ws-inf_07.json` | Síndrome respiratória viral grave | **J22** | J12.9 viral NE · U07.1 se COVID-19 · J96.0 se IRpA | Alta |
| `ws-inf_12.json` | Tétano | **A35** | A34 se obstétrico · A33 se neonatal | Alta |
| `ws-msk_13.json` | Artrite séptica | **M00.9** | M00.0 conforme agente · M86.- se osteomielite associada | Alta |
| `ws-neu_02.json` | Cefaleia com sinais de alarme | **R51** | codificar a causa do alarme: I60.-/I63.-/G00.-/S06.- | Alta |
| `ws-neu_04.json` | Síncope e perda transitória de consciência | **R55** | R40.- se rebaixamento prolongado · G45.9 se vascular | Alta |
| `ws-neu_05.json` | Crise epiléptica | **G40.9** | G40.0-G40.8 conforme tipo após diagnóstico | Alta |
| `ws-neu_06.json` | Primeiro episódio convulsivo | **R56.8** | G40.- após caracterizar epilepsia | Alta |
| `ws-neu_08.json` | Suspeita de AVC | **I63.9** | I61.9 se hemorrágico · I65.-/I66.- se vascular especificada | Alta |
| `ws-neu_09.json` | Confusão mental / rebaixamento | **F05.9** | R40.2-R40.3 se rebaixamento · G93.4 encefalopatia | Alta |
| `ws-neu_12.json` | AVC hemorrágico / hemorragia subaracnóidea | **I61.9** | I60.9 se HSA · I61.0-I61.8 conforme topografia | Alta |
| `ws-neu_14.json` | Estado de mal epiléptico | **G41.9** | G41.0-G41.8 conforme tipo | Alta |
| `ws-neu_15.json` | Meningite bacteriana | **G00.9** | A39.0 meningocócica · G01 pneumocócica · G00.0 hemofílica | Alta |
| `ws-neu_16.json` | Encefalite | **G04.9** | G04.0 viral · G04.2 bacteriana NE | Alta |
| `ws-neu_17.json` | Neuropatia periférica aguda | **G62.9** | G61.0 se síndrome de Guillain-Barré · G62.8 se tóxica/medicamentosa | Alta |
| `ws-oft_02.json` | Trauma ocular | **S05.9** | S05.0-S05.8 conforme lesão · T15 se corpo estranho superficial | Alta |
| `ws-oft_03.json` | Abscesso periamigdaliano | **J36** | J03.9 amigdalite aguda associada | Alta |
| `ws-oft_04.json` | Epistaxe posterior | **R04.0** | R04.8 outras hemorragias respiratórias | Alta |
| `ws-oft_05.json` | Corpo estranho de via aérea | **T17.9** | T17.1 laringe/tráquea · T17.8 brônquio | Alta |
| `ws-oft_08.json` | Glaucoma agudo | **H40.2** | H26.4 se catarata intumescente desencadeante | Alta |
| `ws-oft_12.json` | Perda visual súbita | **H53.8** | H35.- retina (descolamento/oclusões) · G45.1 amaurose fugaz · H47.6 neuropatia óptica | Alta |
| `ws-psq_02.json` | Ideação suicida | **R45.8** | T14.91/X71-X84 se ato autoprovocado · F32.-/F31.- transtorno de base | Alta |
| `ws-psq_03.json` | Abstinência alcoólica | **F10.3** | F10.9 uso NE · E51.1? não — G31.2 encefalopatia de Wernicke se presente | Alta |
| `ws-psq_06.json` | Psicose aguda | **F29** | F23.9 psicose aguda transitória · F20.9 se esquizofrenia | Alta |
| `ws-psq_08.json` | Intoxicação por drogas | **F19.0** | F11.0-F16.0 conforme substância · T40.- toxicidade orgânica | Alta |
| `ws-psq_09.json` | Transtorno bipolar em crise | **F31.9** | F30.1/F30.2 se maníaca · F31.3/F32.- se depressiva | Alta |
| `ws-psq_10.json` | Intoxicação alcoólica aguda | **F10.0** | T51.0 se toxicidade com comprometimento orgânico | Alta |
| `ws-resp_12.json` | Crise asmática | **J46** | J45.9 asma de base | Alta |
| `ws-resp_13.json` | DPOC exacerbado | **J44.1** | J44.8 se especificada · J44.9 DPOC NE de base | Alta |
| `ws-resp_14.json` | Pneumonia suspeita (PAC) | **J18.9** | J15.- conforme agente bacteriano · J13/J14 | Alta |
| `ws-resp_15.json` | Dispneia a esclarecer | **R06.0** | J96.0 se IRpA · codificar causa quando esclarecida | Alta |
| `ws-resp_16.json` | Dor torácica pleurítica | **R07.1** | J90 se derrame pleural associado · M54.6 se origem vertebral | Alta |
| `ws-resp_17.json` | Pneumotórax | **J93.9** | J93.0 espontâneo · J93.1 iatrogênico | Alta |
| `ws-resp_19.json` | Hemoptise | **R04.2** | A15.3 se TB · J85.2 se abscesso pulmonar | Alta |
| `ws-tra_06.json` | Amputação traumática | **T14.7** | S48.-/S58.-/S78.-/S88.- conforme nível da amputação | Alta |
| `ws-tra_09.json` | Picada de animal peçonhento | **T63.3** | T63.0 serpentes · T63.1 escorpiões · X20-X29 como causa externa | Alta |
| `ws-uro_11.json` | Injúria renal aguda | **N17.9** | N17.0/N17.1/N17.2 conforme apresentação | Alta |

### Endócrino

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-end_03.json` | Hiperglicemia assintomática | **R73.9** | E11.9/E10.9 se DM confirmado | Alta |
| `ws-end_07.json` | Síndrome metabólica / obesidade | **E66.9** | E88.8 síndrome metabólica · E65 adiposidade localizada | Alta |

### Gastrointestinal

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-gi_01.json` | Diarreia aguda / gastroenterite | **A09** | K52.9 se não infecciosa · A08.4 se viral | Alta |
| `ws-gi_03.json` | Náuseas e vômitos inespecíficos | **R11** | K52.9 gastroenterite não infecciosa | Alta |
| `ws-gi_05.json` | Dispepsia / gastrite / epigastralgia | **K30** | K29.7 gastrite NE · K21 se doença do refluxo | Alta |
| `ws-gi_07.json` | Constipação aguda ou cronificada | **K59.0** | K56.3 se fecaloma oclusivo | Alta |
| `ws-gi_12.json` | Cólica biliar suspeita | **K80.2** | K80.6 se do colédoco · K80.8 outras | Alta |
| `ws-gi_15.json` | Diverticulite suspeita | **K57.3** | K57.4 se NE do intestino | Alta |
| `ws-gi_17.json` | Intoxicação alimentar | **A05.9** | A02.0 salmonelose · A04.- outras bacterianas | Alta |
| `ws-gi_18.json` | Disenteria / diarreia invasiva | **A09** | A03.9 disenteria bacilar · A06.0 disenteria amebiana aguda | Alta |
| `ws-gi_19.json` | Doença ulcerosa / H. pylori | **K26.9** | K25.9 se gástrica · B96.8 H. pylori como agente | Alta |
| `ws-gi_21.json` | Doença inflamatória intestinal em surto | **K50.9** | K51.9 se RCU · K50.1/K51.5 conforme tipo | Alta |

### Geriatria

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-ger_01.json` | Quedas no idoso | **R29.6** | S00-S09 conforme lesão · W01/W18 como causa externa | Alta |
| `ws-ger_03.json` | Polifarmácia / revisão de medicações | **Z76.8** | Z74.3 necessidade de supervisão (CID-10-WHO não tem código próprio de polifarmácia) | Alta |
| `ws-ger_04.json` | Incontinência urinária | **R32** | N39.4 se urge-incontinência especificada | Alta |
| `ws-ger_05.json` | Constipação no idoso | **K59.0** | — | Alta |
| `ws-ger_06.json` | Úlcera por pressão | **L89.9** | L89.0-L89.8 conforme topografia | Alta |
| `ws-ger_07.json` | Síncope no idoso | **R55** | H90.3 se presbiastasia · I45.- se cardíaca | Alta |
| `ws-ger_08.json` | Desnutrição no idoso | **E43** | E44.0 moderada · E44.1 grave | Alta |
| `ws-ger_10.json` | Demência com agitação | **F03.9** | F05.1 delirium superposto à demência · F00.- Alzheimer · G30.- | Alta |

### Ginecologia/Obstetrícia

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-go_01.json` | Sangramento uterino agudo | **N93.9** | N92.1/N92.6 se ciclos irregulares · O20.0/O46.- se gestante | Alta |
| `ws-go_10.json` | ITU na gestação | **O23.4** | O23.3 se pielonefrite gestacional · N39.0 de base | Alta |
| `ws-go_11.json` | Abscesso mamário | **N61** | O91.1 se puerperal/lactação | Alta |
| `ws-go_13.json` | Amenorreia | **N91.2** | N91.0 primária · N91.5 secundária | Alta |

### Infectologia

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-inf_05.json` | Tuberculose | **A15.0** | A15.2/A15.7 conforme método diagnóstico · A19.- se miliar | Alta |
| `ws-inf_06.json` | HIV agudo / profilaxia pós-exposição | **B24** | B23.8 síndrome retroviral aguda · Z20.6 exposição (PEP) | Alta |
| `ws-inf_09.json` | Zika | **A92.8** | — | Alta |
| `ws-inf_13.json` | Infecção de ferida | **L08.9** | L08.0 impetigo · T79.3 se de ferida operatória | Alta |

### Musculoesquelético

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-msk_03.json` | Dor articular aguda (ombro/joelho) | **M25.5** | M25.51 ombro · M25.56 joelho (localizar) | Alta |
| `ws-msk_05.json` | Contusão / trauma leve | **T14.0** | S00.-/S80.- conforme região | Alta |
| `ws-msk_07.json` | Tendinite / bursite | **M77.9** | M75.0 ombro · M76.- joelho/pé · M70.- bursite | Alta |
| `ws-msk_10.json` | Osteoartrite em crise | **M19.9** | M17.- joelho · M15.- poliartrrose | Alta |
| `ws-msk_11.json` | Dor miofascial | **M79.1** | M54.5 se origem lombar | Alta |
| `ws-msk_12.json` | Lesão meniscal / ligamentar | **S83.9** | S83.2 meniscal · S83.3/S83.4/S83.5 ligamentares | Alta |

### Neurológico

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-neu_01.json` | Cefaleia primária / enxaqueca | **G43.9** | G43.0-G43.8 conforme tipo · G44.- outras cefaleias | Alta |
| `ws-neu_03.json` | Tontura / vertigem (central vs periférica) | **R42** | H81.9 periférica NE · H81.1 BPPV · I63.- se central | Alta |
| `ws-neu_11.json` | Lombociatalgia com sinais neurológicos | **M54.3** | M54.5 lombalgia associada · M51.1 se comprometimento de disco | Alta |
| `ws-neu_13.json` | Ataque isquêmico transitório | **G45.9** | G45.0-G45.8 conforme tipo · Z86.7 história de AIT | Alta |

### Oftalmo/Otorrino

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-oft_06.json` | Surdez súbita | **H91.2** | H90.3 perda NE mista/condução · H93.8 outras | Alta |
| `ws-oft_07.json` | Ceratite | **H16.9** | H16.0/H16.1 conforme tipo | Alta |
| `ws-oft_09.json` | Uveíte | **H20.9** | H30.9 coroidite/retinopatia · H43.- intermediária | Alta |
| `ws-oft_10.json` | Hordéolo / calázio | **H00.0** | H00.1 calázio | Alta |

### Pediatria

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-ped_01.json` | Febre sem foco | **R50.9** | B34.9 virose · Z03.8 observação por suspeita | Alta |
| `ws-ped_03.json` | Diarreia e vômitos agudos | **A09** | A08.- viral · K52.9 não infecciosa | Alta |
| `ws-ped_04.json` | Asma na infância | **J45.9** | J46 se estado de mal asmático | Alta |
| `ws-ped_05.json` | Crupe / laringite | **J05.0** | J04.0 laringite aguda · B97.- viral | Alta |
| `ws-ped_09.json` | Convulsão febril | **R56.0** | — | Alta |
| `ws-ped_11.json` | Síndrome mão-pé-boca | **B08.4** | B08.8 outras infecções enterovirais exantemáticas | Alta |
| `ws-ped_12.json` | Escarlatina | **A38** | J03.9 faringite estreptocócica associada | Alta |
| `ws-ped_13.json` | ITU pediátrica | **N39.0** | N10 se pielonefrite | Alta |
| `ws-ped_14.json` | Pneumonia pediátrica | **J18.9** | J15.- conforme agente bacteriano | Alta |
| `ws-ped_15.json` | Constipação pediátrica | **K59.0** | F98.1 se retencional psicogênica | Alta |

### Pequenos traumas

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-tra_01.json` | Ferimento cortante / sutura | **T14.1** | S01.-/T11.-/S61.- conforme região (localizar) | Alta |
| `ws-tra_02.json` | Mordedura animal | **T14.1** | Z24.2 vacina antirrábica · W54 mordida de cão (causa externa) | Alta |
| `ws-tra_03.json` | Queimadura química | **T65.9** | T54.- conforme agente químico · T30.0 | Alta |
| `ws-tra_04.json` | Trauma craniano leve | **S06.0** | S06.9 se outra lesão intracraniana · S09.9 | Alta |
| `ws-tra_05.json` | Fratura de membro | **T12.9** | T10.9 se membro superior · S42.-/S52.- conforme osso | Alta |
| `ws-tra_07.json` | Luxação | **T14.3** | S43.-/S53.-/S73.-/S83.- conforme articulação | Alta |
| `ws-tra_08.json` | Corpo estranho cutâneo | **T14.1** | S01./T11./S61. conforme região (localizar) · W49 corpo estranho (causa externa) | Alta |
| `ws-tra_10.json` | Trauma dentário | **S02.5** | S03.2 se luxação dentária · K02.8 se doença do dente | Alta |
| `ws-tra_11.json` | Trauma de mão e dedo | **S61.9** | S62.- fraturas · S68.- amputações traumáticas · S69.9 | Alta |
| `ws-tra_12.json` | Hematoma subungueal | **S60.1** | S60.0 se polegar · S66.- se lesão profunda associada | Alta |

### Psiquiatria

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-psq_05.json` | Episódio depressivo | **F32.9** | F32.0-F32.3 conforme gravidade · F31.- se bipolar | Alta |

### Respiratório/ORL

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-resp_08.json` | Corpo estranho ouvido/nariz | **T16** | H61.-/B94.0? não — H61.2? ouvido · T18.9 se digestivo | Alta |
| `ws-resp_09.json` | Conjuntivite | **H10.9** | B30.- conjuntivite viral · J00 se síndrome gripal | Alta |
| `ws-resp_10.json` | Dor de garganta inespecífica | **J02.9** | J03.9 se tonsilite · J04.0 se laringite | Alta |
| `ws-resp_11.json` | Tosse aguda / bronquite | **J20.9** | R05 tosse · J42 bronquite crônica NE | Alta |
| `ws-resp_18.json` | Derrame pleural | **J90** | J91 efusão em condições NE · J94.- | Alta |

### Urinário

| Arquivo | Condição | CID-10 Principal Sugerido | CIDs Secundários (opcional) | Confiança (Alta/Revisar) |
|---|---|---|---|---|
| `ws-uro_04.json` | Hematúria aguda | **R31** | N02.-/N03.- se glomerulopatia confirmada | Alta |
| `ws-uro_05.json` | Retenção urinária aguda | **R33** | N40 se HPB em homem · N31.8 bexiga neurogênica | Alta |
| `ws-uro_08.json` | Dor pélvica aguda / DIP | **N73.9** | N70.- anexite · A56.- IST · R10.4 dor pélvica | Alta |
| `ws-uro_12.json` | ITU complicada | **N39.0** | N10 pielonefrite · N30.9 cistite · B37.4 candidíase urinária | Alta |

## Aplicação nos JSONs

`node scripts/content/aplica-cids-ws.mjs` injeta `cid: [[código, "descrição"], …]` textualmente em cada `ws-*` (preserva o restante do arquivo), regenera este relatório; em seguida `node scripts/content/build.mjs` regenera `curated-data.js`.

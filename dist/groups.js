const descendantCount=node=>(node.children||[]).reduce((total,child)=>total+1+descendantCount(child),0);const itemCountLabel=node=>{const total=descendantCount(node);return total+(total===1?' item':' itens')};
// Configuração única de títulos, cores e hierarquia dos cadastros financeiros.
const groupConfig={'tipos-venda':{title:'VND - Tipos de Venda',color:'#eab308',code:'',flat:true,singular:'tipo de venda',plural:'tipos de venda'},'bandeiras':{title:'VND - Tipos de Bandeiras Cartões',color:'#eab308',code:'',flat:true,singular:'bandeira',plural:'bandeiras'},'operadoras':{title:'VND - Tipos de Operadoras Cartões',color:'#eab308',code:'',flat:true,singular:'operadora',plural:'operadoras'},'computadores':{title:'VND - Computadores',color:'#eab308',code:'VND'},contas:{title:'CNT - Grupos de Contas',color:'#f97316',code:'CNT'},vendas:{title:'VND - Grupos de Vendas',color:'#eab308',code:'VND'},retiradas:{title:'RET - Grupos de Retiradas',color:'#2563eb',code:'RET'},mercadorias:{title:'MER - Grupos de Mercadorias',color:'#22c55e',code:'MER'},despesas:{title:'DES - Grupos de Despesas',color:'#ef4444',code:'DES'}};
// Ícone da bandeira que não é logo (Rodrigo, 29/11/2026): só a moldura e o desenho na cor da bandeira, fundo transparente, como os logos das outras bandeiras.
const contornoDaBandeira=(badge,cor)=>{badge.classList.add('icone-contorno');badge.style.setProperty('--icon-accent','transparent');badge.style.setProperty('--icone-cor',cor);badge.style.setProperty('--icon-ink',cor);badge.style.color=cor};
const groupSeed={
  "mercadorias": [
    {
      "id": "g0",
      "name": "CIGARROS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g0s0",
          "name": "TRADICIONAIS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s1",
          "name": "PALHA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s2",
          "name": "ACESSORIOS: CEDA/ISQUEIRO/ETC",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g1",
      "name": "BOMBONIERI",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g1s0",
          "name": "CHICLETES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g1s1",
          "name": "BALAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g1s2",
          "name": "CHOCOLATES",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g2",
      "name": "SORVETES",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g2s0",
          "name": "POTES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g2s1",
          "name": "PICOLÉS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g3",
      "name": "BEBIDAS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g3s0",
          "name": "REFRIGERANTES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g3s1",
          "name": "CERVEJAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g3s2",
          "name": "SUCOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g3s3",
          "name": "ISOTÔNICOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g3s4",
          "name": "ÁGUAS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g4",
      "name": "FRIOS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g4s0",
          "name": "MUSSARELAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g4s1",
          "name": "QUEIJO PRATO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g4s2",
          "name": "QUEIJO PARMESÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g4s3",
          "name": "PRESUNTOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g4s4",
          "name": "APRESUNTADOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g4s5",
          "name": "PEITO PERUS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g4s6",
          "name": "MORTADELAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g4s7",
          "name": "SALAMINHOS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g5",
      "name": "LATICÍNIOS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g5s0",
          "name": "MANTEIGAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g5s1",
          "name": "REQUEIJÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g5s2",
          "name": "PATÊS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g5s3",
          "name": "QUEIJOS/EMBUTIDOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g5s4",
          "name": "LEITES SAQUINHO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g5s5",
          "name": "LEITES UHT LONGA VIDA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g5s6",
          "name": "IOGURTES",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g6",
      "name": "BISCOITOS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g6s0",
          "name": "DOCES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s1",
          "name": "SALGADOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s2",
          "name": "REVENDA MARCA PRALIS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g7",
      "name": "MERCEARIA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g7s0",
          "name": "ALIMENTOS BÁSICOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g7s1",
          "name": "ALIMENTOS DIVERSOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g7s2",
          "name": "NÃO ALIMENTOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g7s3",
          "name": "HIGIENE PESSOAL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g7s4",
          "name": "PRODUTOS DE LIMPEZA",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g8",
      "name": "CONGELADOS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g8s0",
          "name": "PÃO DE QUEIJO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g8s1",
          "name": "MINI SALGADO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g9",
      "name": "POLPA DE FRUTA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g9s0",
          "name": "REFRESQUEIRA",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g10",
      "name": "FAB. PRÓPRIA PROD FINAL",
      "papelProducao": "final",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g10s0",
          "name": "PANIFICAÇÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s1",
          "name": "CONFEITARIA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s2",
          "name": "SALGADOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s3",
          "name": "SANDUÍCHE",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s4",
          "name": "ALMOÇO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s5",
          "name": "SALADAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s6",
          "name": "MASSAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s7",
          "name": "BEBIDAS/COPA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s8",
          "name": "LANCHES/CHAPA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s9",
          "name": "ACRECIMOS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g11",
      "name": "FAB. PRÓPRIA PROD BASE",
      "papelProducao": "base",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g11s0",
          "name": "RECHEIOS PRALIS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g11s1",
          "name": "MASSAS PRALIS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g11s2",
          "name": "CORBERTURAS PRALIS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g11s3",
          "name": "INGREDIENTES PRALIS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g12",
      "name": "EMBALAGENS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g12s0",
          "name": "ISOPOR",
          "active": true,
          "icon": 0
        },
        {
          "id": "g12s1",
          "name": "PAPEL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g12s2",
          "name": "PLASTICO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g12s3",
          "name": "LAMINADOS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g13",
      "name": "MAT. PRIMA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g13s0",
          "name": "CONDIMENTOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s1",
          "name": "FARINHAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s2",
          "name": "FERMENTOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s3",
          "name": "REFORCADORES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s4",
          "name": "AÇÚCARES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s5",
          "name": "SAL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s6",
          "name": "MASSAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s7",
          "name": "GRÃOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s8",
          "name": "CHOCOLATES EM PÓ",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s9",
          "name": "COCOLATES EM BARRA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s10",
          "name": "FRIOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s11",
          "name": "LATICÍNIOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s12",
          "name": "LEITES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s13",
          "name": "LEITE CONDENSADO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s14",
          "name": "FRUTAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s15",
          "name": "LEGUMES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s16",
          "name": "VERDURAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s17",
          "name": "PROTEINAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g13s18",
          "name": "REFRIGERANTES",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g14",
      "name": "PATRIMONIO NÃO VENDAS",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g15",
      "name": "INATIVOS",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g16",
      "name": "MATERIAL LIMPEZA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g16s0",
          "name": "EMPRESA",
          "active": true,
          "icon": 0
        }
      ]
    }
  ],
  "despesas": [
    {
      "id": "g0",
      "name": "IMPOSTOS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g0s0",
          "name": "FEDERAL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s1",
          "name": "ESTADUAL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s2",
          "name": "MUNICIPAL",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g1",
      "name": "TAXA CARTÕES",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g1s0",
          "name": "CREDITO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g1s1",
          "name": "DEBITO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g1s2",
          "name": "VOUCHER",
          "active": true,
          "icon": 0
        },
        {
          "id": "g1s3",
          "name": "PIX",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g2",
      "name": "ALUGUEL",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g3",
      "name": "IPTU",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g4",
      "name": "ÁGUA",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g5",
      "name": "ENERGIA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g5s0",
          "name": "ELÉTRICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g5s1",
          "name": "SOLAR",
          "active": true,
          "icon": 0
        },
        {
          "id": "g5s2",
          "name": "GÁS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g6",
      "name": "OUTRAS DESP. FIXAS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g6s0",
          "name": "SINDICATO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s1",
          "name": "HOSPEDAGEM EMAIL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s2",
          "name": "CONTABILIDADE",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s3",
          "name": "SIST. OPERACIONAIS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s4",
          "name": "DETETIZADORA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s5",
          "name": "MEDICINA TRABALHO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s6",
          "name": "SEGURO LOJA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s7",
          "name": "ADVOGADOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g6s8",
          "name": "SEGURANÇA",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g7",
      "name": "TELEFONIA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g7s0",
          "name": "INTERNET",
          "active": true,
          "icon": 0
        },
        {
          "id": "g7s1",
          "name": "TELEFONE",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g8",
      "name": "FOLHA PAG",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g8s0",
          "name": "PAGAMENTO 5º",
          "active": true,
          "icon": 0
        },
        {
          "id": "g8s1",
          "name": "ADIANTAMENTO 20°",
          "active": true,
          "icon": 0
        },
        {
          "id": "g8s2",
          "name": "CONTRATO TRABALHO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g8s3",
          "name": "OUTROS ADIANTAMENTOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g8s4",
          "name": "PAGAMENTOS EXTRAS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g9",
      "name": "PREMIAÇÃO",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g9s0",
          "name": "SALÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g9s1",
          "name": "PRODUÇÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g9s2",
          "name": "ADM",
          "active": true,
          "icon": 0
        },
        {
          "id": "g9s3",
          "name": "MISTO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g10",
      "name": "BENEFÍCIOS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g10s0",
          "name": "PLANO DE SAÚDE",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s1",
          "name": "PLANO ODONTOLÓGICO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s2",
          "name": "SEGURO DE VIDA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s3",
          "name": "CESTA BÁSICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s4",
          "name": "SEGUROS VIDA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g10s5",
          "name": "ALIMENTAÇÃO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g11",
      "name": "DIARIAS E H. EXTRAS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g11s0",
          "name": "DIÁRIA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g11s1",
          "name": "HORA EXTRA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g11s2",
          "name": "VALE TRANS.",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g12",
      "name": "ENCARGOS SOCIAIS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g12s0",
          "name": "PREVIDÊNCIA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g12s1",
          "name": "FUNDO GARANTIA",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g13",
      "name": "VALE TRANS.",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g14",
      "name": "13º",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g15",
      "name": "FÉRIAS E RESCISÕES",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g15s0",
          "name": "FÉRIAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g15s1",
          "name": "RECISOES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g15s2",
          "name": "MULTAS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g16",
      "name": "UNIFORMES",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g16s0",
          "name": "GERAL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g16s1",
          "name": "PRODUÇÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g16s2",
          "name": "SALÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g16s3",
          "name": "ADM",
          "active": true,
          "icon": 0
        },
        {
          "id": "g16s4",
          "name": "MISTO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g17",
      "name": "DIRETORIA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g17s0",
          "name": "CEO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g17s1",
          "name": "COO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g18",
      "name": "MANUT. EMPRESA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g18s0",
          "name": "SERVIÇO ELÉTRICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s1",
          "name": "SERVIÇO HIDRÁULICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s2",
          "name": "SERVIÇO MÁQ./EQUIP.",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s3",
          "name": "SERVIÇO MOB./BALCÕES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s4",
          "name": "SERVIÇO UTENC./FERRA.",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s5",
          "name": "MAT. E PECAS ELÉTRICO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s6",
          "name": "MAT. E PECAS HIDRÁULICO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s7",
          "name": "MAT. E PECAS EST. FISICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s8",
          "name": "MAT. E PECAS MÁQ./EQUIP.",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s9",
          "name": "MAT. E PECAS MOB./BALCÕES",
          "active": true,
          "icon": 0
        },
        {
          "id": "g18s10",
          "name": "MAT. E PECAS UTENC./FERRA.",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g19",
      "name": "DOAÇÃO",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g20",
      "name": "GELO",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g21",
      "name": "MAT. ESCRITÓRIO",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g22",
      "name": "DATAS COMEMORATIVAS",
      "active": true,
      "icon": 0,
      "children": []
    },
    {
      "id": "g23",
      "name": "DESP. BANCÁRIAS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g23s0",
          "name": "JUROS",
          "active": true,
          "icon": 0
        },
        {
          "id": "g23s1",
          "name": "IOF",
          "active": true,
          "icon": 0
        },
        {
          "id": "g23s2",
          "name": "SERVIÇOS",
          "active": true,
          "icon": 0
        }
      ],
      "directEntry": true
    },
    {
      "id": "g24",
      "name": "MAT. LIMPEZA",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g24s0",
          "name": "PAPEL TOALHA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g24s1",
          "name": "PRODUTO QUÍMICO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g24s2",
          "name": "UTENC. DESCARTÁVEIS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g25",
      "name": "TRANSPORTE",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g25s0",
          "name": "COMBUSTÍVEL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g25s1",
          "name": "LIMPEZA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g25s2",
          "name": "ESTACIONAMENTO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g25s3",
          "name": "MANUTENÇÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g25s4",
          "name": "MOTORISTA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g25s5",
          "name": "SEGURO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g25s6",
          "name": "TAXAS E DOCUMENTAÇÃO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g26",
      "name": "TREINAMENTO",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g26s0",
          "name": "GERAL",
          "active": true,
          "icon": 0
        },
        {
          "id": "g26s1",
          "name": "PRODUÇÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g26s2",
          "name": "SALÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g26s3",
          "name": "ADM",
          "active": true,
          "icon": 0
        },
        {
          "id": "g26s4",
          "name": "MISTO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g27",
      "name": "MARKETING",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g27s0",
          "name": "SOCIAL MÍDIA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g27s1",
          "name": "GRAFICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g27s2",
          "name": "TRÁFEGO",
          "active": true,
          "icon": 0
        },
        {
          "id": "g27s3",
          "name": "INFLUENCER",
          "active": true,
          "icon": 0
        },
        {
          "id": "g27s4",
          "name": "DSIGNER",
          "active": true,
          "icon": 0
        },
        {
          "id": "g27s5",
          "name": "COPI",
          "active": true,
          "icon": 0
        },
        {
          "id": "g27s6",
          "name": "OUTROS MAT. CAMPANHA",
          "active": true,
          "icon": 0
        },
        {
          "id": "g27s7",
          "name": "ÁUDIO, IMAGEM E VÍDEO",
          "active": true,
          "icon": 0
        }
      ]
    }
  ],
  "vendas": [
    {
      "id": "g0",
      "name": "CAIXA PDV",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g0s0",
          "name": "1M",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s1",
          "name": "1T",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s2",
          "name": "2M",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s3",
          "name": "2T",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s4",
          "name": "3M",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s5",
          "name": "3T",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s6",
          "name": "4M",
          "active": true,
          "icon": 0
        },
        {
          "id": "g0s7",
          "name": "4T",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g1",
      "name": "NFE",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g1s0",
          "name": "EMPRESAS",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "g2",
      "name": "DELIVERY",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "g2s0",
          "name": "IFOOD",
          "active": true,
          "icon": 0
        }
      ]
    }
  ],
  "retiradas": [
    {
      "id": "ret-g0",
      "name": "INVESTIMENTO",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "ret-g0s0",
          "name": "BENFEITORIA ELÉTRICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s1",
          "name": "BENFEITORIA HIDRÁULICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s2",
          "name": "BENFEITORIA ESTRUTURA FÍSICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s3",
          "name": "MÁQUINAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s4",
          "name": "MOBILIÁRIO",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s5",
          "name": "UTENSÍLIOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s6",
          "name": "EQUIPAMENTOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s7",
          "name": "INFORMÁTICA",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s8",
          "name": "VITRINES / BALCÕES",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s9",
          "name": "FERRAMENTAS",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s10",
          "name": "VEÍCULOS",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g0s11",
          "name": "MATERIAL ELÉTRICO",
          "active": true,
          "icon": 0,
          "usaPatrimonio": false
        },
        {
          "id": "ret-g0s12",
          "name": "MATERIAL HIDRÁULICO",
          "active": true,
          "icon": 0,
          "usaPatrimonio": false
        },
        {
          "id": "ret-g0s13",
          "name": "MATERIAL DE CONSTRUÇÃO",
          "active": true,
          "icon": 0,
          "usaPatrimonio": false
        }
      ]
    },
    {
      "id": "ret-g1",
      "name": "SÓCIOS",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "ret-g1s0",
          "name": "RODRIGO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "ret-g2",
      "name": "PRO LABORE",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "ret-g2s0",
          "name": "RODRIGO",
          "active": true,
          "icon": 0
        }
      ]
    },
    {
      "id": "ret-g3",
      "name": "PARTICIPAÇÃO",
      "active": true,
      "icon": 0,
      "children": [
        {
          "id": "ret-g3s0",
          "name": "PRODUÇÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g3s1",
          "name": "SALÃO",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g3s2",
          "name": "ADM",
          "active": true,
          "icon": 0
        },
        {
          "id": "ret-g3s3",
          "name": "MISTO",
          "active": true,
          "icon": 0
        }
      ]
    }
  ]
};
groupSeed['tipos-venda']=[{"id": "sale-type-0", "name": "I - DINHEIRO (VND)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-1", "name": "D - DEBITO (VND/TRAN)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-2", "name": "C - CREDITO (VND/TRANS)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-3", "name": "V - VOUCHER (VND/TRANS)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-4", "name": "P - PIX (VND/TRANS)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-5", "name": "R - CLIENTES (VND/TRANS)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-6", "name": "E - COLABORADORES (VND/DES)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-7", "name": "L - ALIMENTAÇÃO -66,6% (VND/DES)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-8", "name": "F - ROUBO/FURTO (VND/DES)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-9", "name": "O - SOCIOS/PROPRIETARIOS (VND/RET)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-10", "name": "S - SOBRA/PERDA -66,6% (MER)", "active": true, "icon": 0, "children": []}, {"id": "sale-type-11", "name": "CREDIARIO", "active": true, "icon": 0, "children": []}, {"id": "sale-type-12", "name": "P - PIX BANCO (VND/TRANS)", "active": true, "icon": 0, "children": []}];
groupSeed.bandeiras=[{"id": "brand-0", "name": "DINHEIRO", "active": true, "icon": 0, "children": []}, {"id": "brand-1", "name": "ELO CREDITO", "active": true, "icon": 0, "children": []}, {"id": "brand-2", "name": "ELO DEBITO", "active": true, "icon": 0, "children": []}, {"id": "brand-3", "name": "VISA DEBITO", "active": true, "icon": 0, "children": []}, {"id": "brand-4", "name": "VISA CREDITO", "active": true, "icon": 0, "children": []}, {"id": "brand-5", "name": "MASTERCARD CREDITO", "active": true, "icon": 0, "children": []}, {"id": "brand-6", "name": "MASTERCARD DEBITO", "active": true, "icon": 0, "children": []}, {"id": "brand-7", "name": "HIPERCARD CREDITO", "active": true, "icon": 0, "children": []}, {"id": "brand-8", "name": "AMEX CREDITO", "active": true, "icon": 0, "children": []}, {"id": "brand-9", "name": "CABAL DEBITO", "active": true, "icon": 0, "children": []}, {"id": "brand-10", "name": "SODEXO ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-11", "name": "SODEXO REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-12", "name": "SODEXO BENEFÍCIOS", "active": true, "icon": 0, "children": []}, {"id": "brand-13", "name": "UP ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-14", "name": "UP REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-15", "name": "UP DEBITO", "active": true, "icon": 0, "children": []}, {"id": "brand-16", "name": "UP CREDITO", "active": true, "icon": 0, "children": []}, {"id": "brand-17", "name": "CABAL ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-18", "name": "CABAL REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-19", "name": "REDECOMPRAS CREDITO", "active": true, "icon": 0, "children": []}, {"id": "brand-20", "name": "REDECOMPRAS ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-21", "name": "REDECOMPRAS REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-22", "name": "ALELO REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-23", "name": "ALELO ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-24", "name": "ALELO BENEFÍCIOS", "active": true, "icon": 0, "children": []}, {"id": "brand-25", "name": "VR ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-26", "name": "VR REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-27", "name": "TICKET. RES REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-28", "name": "TICKET. RES ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-29", "name": "TICKET. RES BENEFÍCIOS", "active": true, "icon": 0, "children": []}, {"id": "brand-30", "name": "GREEN CARD ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-31", "name": "GREEN CARD REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-32", "name": "BEN VISA VALE ALIMENTAÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-33", "name": "BEN VISA VALE REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-34", "name": "BK BANK BENEFÍCIOS", "active": true, "icon": 0, "children": []}, {"id": "brand-35", "name": "PIX DEBITO", "active": true, "icon": 0, "children": []}, {"id": "brand-36", "name": "MAESTRO DEBITO", "active": true, "icon": 0, "children": []}, {"id": "brand-37", "name": "MAESTRO CREDITO", "active": true, "icon": 0, "children": []}, {"id": "brand-38", "name": "PLUXEE REFEIÇÃO", "active": true, "icon": 0, "children": []}, {"id": "brand-39", "name": "PLUXEE GIFT", "active": true, "icon": 0, "children": []}, {"id": "brand-40", "name": "PLUXEE ALIMENTÇÃO", "active": true, "icon": 0, "children": []}];groupSeed.operadoras=[{"id": "operator-0", "name": "Stone", "active": true, "icon": 0, "children": []}, {"id": "operator-1", "name": "Getnet", "active": true, "icon": 0, "children": []}, {"id": "operator-2", "name": "Cielo", "active": true, "icon": 0, "children": []}, {"id": "operator-3", "name": "PagBank", "active": true, "icon": 0, "children": []}, {"id": "operator-4", "name": "SafraPay", "active": true, "icon": 0, "children": []}, {"id": "operator-5", "name": "Rede", "active": true, "icon": 0, "children": []}, {"id": "operator-6", "name": "Mercado Pago", "active": true, "icon": 0, "children": []}, {"id": "operator-7", "name": "SumUp", "active": true, "icon": 0, "children": []}, {"id": "operator-8", "name": "Ton", "active": true, "icon": 0, "children": []}, {"id": "operator-9", "name": "InfinitePay", "active": true, "icon": 0, "children": []}];
groupSeed.despesas.find(g=>g.name==='DESP. BANCÁRIAS').directEntry=true;
const groupStorage='cicluz-financial-hierarchy-v1';
let financialGroups;try{financialGroups=JSON.parse(localStorage.getItem(groupStorage)||'null')}catch{}
if(!financialGroups||typeof financialGroups!=='object')financialGroups=structuredClone(groupSeed);
const normalized=s=>s.normalize('NFD').replace(/[\u0300-\u036f\u2060]/g,'').replace(/\s+/g,' ').trim().toUpperCase();
// Reconcile the complete imported lists once, retaining edits, states and added records.
const importRevision='cicluz-financial-import-complete-v3-ret';
if(!localStorage.getItem(importRevision)){
 for(const [key,seeds] of Object.entries(groupSeed)){
  if(!Array.isArray(financialGroups[key]))financialGroups[key]=[];
  for(const seed of seeds){let group=financialGroups[key].find(g=>g.id===seed.id||normalized(g.name)===normalized(seed.name));
   if(!group){financialGroups[key].push(structuredClone(seed));continue}
   if(!Array.isArray(group.children))group.children=[];
   if(seed.directEntry)group.directEntry=true;
   for(const child of seed.children)if(!group.children.some(c=>c.id===child.id||normalized(c.name)===normalized(child.name)))group.children.push(structuredClone(child));
  }
 }
 try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups));localStorage.setItem(importRevision,'1')}catch{}
}

// Preserve financial groups created in the earlier flat editor.
if(!localStorage.getItem('cicluz-financial-legacy-import-v1')){
 for(const key of ['retiradas','vendas','mercadorias','despesas']){
  const code=groupConfig[key].code;
  for(const raw of (Array.isArray(tiGroups[key])?tiGroups[key]:[])){
   if(typeof raw!=='string')continue;
   const clean=raw.replace(new RegExp('^'+code+'\\s+','i'),'').trim();if(!clean)continue;
   const split=clean.indexOf(' - '),groupName=split<0?clean:clean.slice(0,split),childName=split<0?'':clean.slice(split+3);
   let group=financialGroups[key].find(g=>normalized(g.name)===normalized(groupName));
   if(!group){group={id:(crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')),name:groupName,active:true,icon:0,children:[]};financialGroups[key].push(group)}
   if(childName&&!group.children.some(c=>normalized(c.name)===normalized(childName)))group.children.push({id:(crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')),name:childName,active:true,icon:0});
  }
 }
 try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups));localStorage.setItem('cicluz-financial-legacy-import-v1','1')}catch{}
}

// VND - Computadores (24/11/2026): grupo › subgrupo, como Grupos de Vendas. O grupo "Computadores" (aparece como "VND Computadores") nasce sozinho; os computadores são os
// subgrupos. Quem já tinha a lista plana da primeira versão (itens sem "children") não perde nada: os itens viram subgrupos desse grupo.
{const novoGrupo=children=>({id:'computadores-grupo',name:'Computadores',active:true,icon:0,children});let mudou=false;
 if(!Array.isArray(financialGroups.computadores)){financialGroups.computadores=[novoGrupo([])];mudou=true}
 else if(financialGroups.computadores.some(item=>!Array.isArray(item.children))){financialGroups.computadores=[novoGrupo(financialGroups.computadores.map(({children,...pc})=>pc))];mudou=true}
 // Os quatro computadores de partida entram UMA vez por conjunto de dados (a marca mora no próprio documento, então vai junto para o servidor e um computador
 // apagado depois não volta). Quem já tem algum com o mesmo nome fica como está.
 if(!financialGroups._computadoresPadrao){const grupo=financialGroups.computadores.find(g=>g.id==='computadores-grupo')||financialGroups.computadores[0];
  if(grupo){['TNP-PC-CXPDV-1','TNP-PC-CXPDV-2','TNP-PC-CXPDV-3','TNP-PC-CXPDV-4'].forEach((nome,i)=>{if(!(grupo.children||(grupo.children=[])).some(c=>normalized(c.name)===normalized(nome)))grupo.children.push({id:'computadores-pc-'+(i+1),name:nome,active:true,icon:0})});financialGroups._computadoresPadrao=true;mudou=true}}
 if(mudou){try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups))}catch{}}}
for(const key of ['tipos-venda','bandeiras','operadoras'])if(!Array.isArray(financialGroups[key])){financialGroups[key]=structuredClone(groupSeed[key]);try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups))}catch{}}
// Taxas na BANDEIRA (Rodrigo, 28/11/2026): as vigências que estavam na operadora (fees.brands[id da bandeira]) passam para bandeira.taxas, ligadas àquela
// operadora (operadoraIds) e com a situação dela (fees.brandStatus → ativa). Nada é apagado: fees continua na operadora, sem uso. Uma vez só (marcador).
if(!localStorage.getItem('cicluz-taxas-na-bandeira-v1')){let mudou=false;for(const op of financialGroups.operadoras||[])for(const [bid,regras] of Object.entries(op.fees?.brands||{})){const b=(financialGroups.bandeiras||[]).find(x=>x.id===bid);if(!b||!Array.isArray(regras)||!regras.length)continue;b.taxas=Array.isArray(b.taxas)?b.taxas:[];for(const r of regras){b.taxas.push({...r,operadoraIds:[op.id],ativa:op.fees?.brandStatus?.[bid]==='ativa'});mudou=true}}let ok=true;if(mudou){try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups))}catch{ok=false}}if(ok)try{localStorage.setItem('cicluz-taxas-na-bandeira-v1','1')}catch{}}
// Ficha do Produto (P-72, resposta 4, Rodrigo, 02/12/2026): os grupos dos fabricados ganham o PAPEL NA PRODUÇÃO (papelProducao 'final' | 'base',
// lido pelo servidor pelo ID do grupo para dar a origem do produto) e o nome novo — FAB. PRÓPRIA → FAB. PRÓPRIA PROD FINAL, FAB. PRÓPRIA BASE →
// FAB. PRÓPRIA PROD BASE —, este SÓ se ainda têm o nome antigo. Uma vez por conjunto de dados (marca no próprio documento, vai junto para o
// servidor e para os outros aparelhos). Nada se apaga; o id do grupo não muda.
if(!financialGroups._papelProducao){const papeis=[['FAB. PRÓPRIA','FAB. PRÓPRIA PROD FINAL','final'],['FAB. PRÓPRIA BASE','FAB. PRÓPRIA PROD BASE','base']];for(const g of financialGroups.mercadorias||[]){const p=papeis.find(([antigo,novo])=>normalized(String(g.name||''))===normalized(antigo)||normalized(String(g.name||''))===normalized(novo));if(!p||g.papelProducao)continue;g.papelProducao=p[2];if(normalized(String(g.name||''))===normalized(p[0]))g.name=p[1]}financialGroups._papelProducao=true;try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups))}catch{}}
// RET › INVESTIMENTO com os grupos do Anexo A do Formulário de Cadastro de Patrimônio (P-65, Rodrigo, 29/11/2026): os 6 subgrupos de antes mantêm o id e
// ganham o nome novo SÓ se ainda têm o nome antigo (o que já foi lançado neles fica: MÁQ./EQUIP. → MÁQUINAS, MOB./BALCÕES → MOBILIÁRIO, UTEN./FERRA. → UTENSÍLIOS);
// entram os que faltam (Equipamentos, Informática, Vitrines / Balcões, Ferramentas, Veículos e os 3 de material, que não usam no patrimônio). Nada se apaga.
if(!localStorage.getItem('cicluz-investimento-anexo-a-v1')){const inv=(financialGroups.retiradas||[]).find(g=>g.id==='ret-g0');const seedInv=groupSeed.retiradas.find(g=>g.id==='ret-g0');if(inv&&seedInv){if(!Array.isArray(inv.children))inv.children=[];const antes={'ret-g0s0':'ELETRICO','ret-g0s1':'HIDRÁULICO','ret-g0s2':'EST. FISICA','ret-g0s3':'MÁQ./EQUIP.','ret-g0s4':'MOB./BALCÕES','ret-g0s5':'UTEN./FERRA.'};for(const seed of seedInv.children){let c=inv.children.find(x=>x.id===seed.id);if(c&&antes[c.id]&&normalized(c.name)===normalized(antes[c.id]))c.name=seed.name;if(!c)c=inv.children.find(x=>normalized(x.name)===normalized(seed.name));if(!c){inv.children.push(structuredClone(seed));continue}if(seed.usaPatrimonio===false&&c.usaPatrimonio===undefined)c.usaPatrimonio=false}}try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups));localStorage.setItem('cicluz-investimento-anexo-a-v1','1')}catch{}}
if(!localStorage.getItem('cicluz-bandeiras-import-v1')){for(const seed of groupSeed.bandeiras){if(!financialGroups.bandeiras.some(g=>g.id===seed.id||normalized(g.name)===normalized(seed.name)))financialGroups.bandeiras.push(structuredClone(seed))}try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups));localStorage.setItem('cicluz-bandeiras-import-v1','1')}catch{}}
if(!localStorage.getItem('cicluz-operadoras-import-v1')){for(const seed of groupSeed.operadoras){if(!financialGroups.operadoras.some(g=>g.id===seed.id||normalized(g.name)===normalized(seed.name)))financialGroups.operadoras.push(structuredClone(seed))}try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups));localStorage.setItem('cicluz-operadoras-import-v1','1')}catch{}}
const groupIcons=[null,icons.groups,icons.launch,icons.records,icons.overview,icons.team,icons.settings];
const groupIconLabels=['Padrão do menu','Grupos','Carteira','Relógio','Painel','Pessoas','Configurações'];
window.CicluzBakeryIcons.forEach(item=>{groupIcons.push(item.path);groupIconLabels.push(item.label)});
const computerIcons=[
 {id:'pc-notebook',label:'Notebook',path:'<path d="M4 6h16v10H4zM2 19h20"/>'},
 {id:'pc-torre',label:'Computador (torre)',path:'<path d="M7 3h10v18H7zM10 7h4M10 11h4M12 17h.01"/>'},
 {id:'pc-servidor',label:'Servidor',path:'<path d="M3 4h18v6H3zM3 14h18v6H3zM7 7h.01M7 17h.01"/>'},
 {id:'pc-tablet',label:'Tablet',path:'<path d="M6 3h12v18H6zM12 18h.01"/>'},
 {id:'pc-celular',label:'Celular',path:'<path d="M8 3h8v18H8zM12 18h.01"/>'},
 {id:'pc-impressora',label:'Impressora',path:'<path d="M7 9V3h10v6M7 18H4v-7h16v7h-3M7 14h10v7H7z"/>'},
 {id:'pc-leitor',label:'Leitor de código de barras',path:'<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 8v8M12 8v8M16 8v8"/>'}
];
computerIcons.forEach(i=>{groupIcons[i.id]=i.path});
function registerCustomGroupIcon(item){groupIcons[item.id]=item.path}CicluzIconLibrary.custom.forEach(registerCustomGroupIcon);window.addEventListener('cicluz-icon-added',e=>registerCustomGroupIcon(e.detail));
function persistGroups(){try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups));return true}catch{alert('Não foi possível salvar neste navegador.');return false}}
/* Horário dos caixas PDV (01/12/2026): leitura dos subgrupos de CAIXA PDV e a ligação ao horário, para a rotina de compras/horarios-dos-caixas.js. definirHorario só preenche subgrupo SEM horário. */
window.CicluzGruposVendas={
/* Início e fim antigos do subgrupo (01/12/2026, aprovado pelo Washington): nada mais os lê; a rotina de compras/horarios-dos-caixas.js os move para uma chave de cópia e os tira do subgrupo. */
subgruposComHorarioAntigo(){const r=[];for(const g of financialGroups.vendas||[])for(const s of g.children||[])if(s.startTime||s.endTime)r.push({grupoId:g.id,grupoNome:g.name,id:s.id,nome:s.name,startTime:s.startTime||'',endTime:s.endTime||''});return r},
limparHorarioAntigo(ids){const alvo=new Set(ids);for(const g of financialGroups.vendas||[])for(const s of g.children||[])if(alvo.has(s.id)){delete s.startTime;delete s.endTime}try{localStorage.setItem(groupStorage,JSON.stringify(financialGroups));return true}catch{return false}},
subgruposDeCaixaPdv(){const g=(financialGroups.vendas||[]).find(x=>x.active!==false&&normalized(x.name)===normalized('CAIXA PDV'));return g?(g.children||[]).filter(s=>s.active!==false&&/^[1-9][MT]$/i.test(String(s.name||'').trim())).map(s=>({id:s.id,nome:String(s.name).trim().toUpperCase(),horarioId:s.horarioId||''})):[]},definirHorario(id,horarioId){for(const x of financialGroups.vendas||[])for(const s of x.children||[])if(s.id===id){if(s.horarioId)return false;s.horarioId=horarioId;return persistGroups()}return false}};
const oldShowTiGroup=showTiGroup;
showTiGroup=function(key,title,icon){const view=document.getElementById('sector-view');window.CicluzComprasUI&&CicluzComprasUI.desfazerTopoDoCartao(view);view.querySelectorAll('.financial-expand-all,.view-alphabetize,.location-tool').forEach(b=>b.remove());view.classList.remove('financial-groups');view.style.removeProperty('--menu-accent');if(key==='contas')return oldShowTiGroup(key,groupConfig.contas.title,icon);if(!groupConfig[key])return oldShowTiGroup(key,title,icon);showFinancialGroup(key,icon)};
// Referência de Custo (pedido do Washington, 19/11/2026): lista de seleção do grupo e do subgrupo de Despesas, Mercadorias e Retiradas. O valor gravado é "valor/grupo", cada um fixo ou variável; o rótulo leva o código da origem.
const groupValueKinds=code=>[['','Nenhuma'],['variavel/variavel','R$ VALOR VARIÁVEL / '+code+' - VARIÁVEL'],['fixo/variavel','R$ FIXO / '+code+' - VARIÁVEL'],['variavel/fixo','R$ VALOR VARIÁVEL / '+code+' - FIXO'],['fixo/fixo','R$ FIXO / '+code+' - FIXO']];
function showFinancialGroup(key,originIcon,editId){
 const formatName=(value,child)=>key==='computadores'&&child?String(value||'').toLocaleUpperCase('pt-BR'):key==='tipos-venda'?formatFinancialName(value).replace(/^([a-z])(?= -)/i,m=>m.toUpperCase()).replace(/\([^)]*\)/g,m=>m.toUpperCase()):formatFinancialName(value);
 const cfg=groupConfig[key],subWord=key==='computadores'?'computador':'subgrupo',view=document.getElementById('sector-view');view.querySelectorAll('.financial-expand-all,.view-alphabetize,.location-tool').forEach(b=>b.remove());const box=document.getElementById('sector-content');
 document.querySelectorAll('.view').forEach(v=>v.classList.remove('show'));view.classList.add('show','financial-groups');view.classList.toggle('financial-hierarchy',!cfg.flat);view.classList.remove('account-orange');setViewOriginColor(view,cfg.color);
 const panel=view.querySelector('.panel');panel.style.setProperty('--panel-color',cfg.color);panel.style.setProperty('--panel-text',(key==='vendas'||key==='computadores'||cfg.flat)?'#785600':key==='mercadorias'?'#12672e':key==='retiradas'?'#174ca1':'#9c1c1c');
 document.getElementById('sector-path').textContent=menuCrumb(tiOrigem[key],'Cadastros Geral',cfg.title);document.getElementById('crumb').textContent=menuCrumb(tiOrigem[key],'Cadastros Geral',cfg.title);
 const defaultIcon=originIcon||moneyMark(key==='vendas'||key==='computadores'||cfg.flat?0:2);view.querySelector('.sector-icon').innerHTML=defaultIcon;
 const selectedPaymentMark=(item,kind=key)=>kind==='operadoras'&&typeof item.icon==='string'&&item.icon.startsWith('operator:')?paymentMarks[item.icon.slice(9)]:!item.icon&&getPaymentMark(kind,item.name);
 const compactText=value=>Array.from(new Intl.Segmenter('pt-BR',{granularity:'grapheme'}).segment(String(value||'').trim()),x=>x.segment).slice(0,3).join('');const itemColor=item=>/^#[0-9a-f]{6}$/i.test(item?.color||'')?item.color:cfg.color;const iconMarkup=(item,kind=key,fallback=defaultIcon)=>{const selectedLogo=selectedPaymentMark(item,kind);if(selectedLogo)return '<img src="'+selectedLogo+'" alt="" class="payment-logo">';if(!item.icon&&/^(?:I\s*-\s*)?DINHEIRO(?:\s|$)/i.test(String(item.name||'')))return fallback;const logo=!item.icon&&getPaymentMark(kind,item.name);if(logo)return '<img src="'+logo+'" alt="" class="payment-logo">';return item.icon?'<svg viewBox="0 0 24 24">'+(groupIcons[item.icon]||icons.groups)+'</svg>':fallback};
 const ti=()=>menuBack(tiOrigem[key],'Cadastros Geral')();
 let query='',mode=cfg.flat?'complete':'grouped',manual=localStorage.getItem('cicluz-'+key+'-sort')==='manual';
 const expanded=new Set();
 function button(text,fn,cls='btn secondary'){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.onclick=fn;return b}
 function ordered(pool){return [...pool].sort((a,b)=>Number(b.active!==false)-Number(a.active!==false)||(manual?0:a.name.localeCompare(b.name,'pt-BR',{numeric:true,sensitivity:'base'})))}
 function list(){setViewOriginColor(view,cfg.color);setSectorBack(ti);box.replaceChildren();window.CicluzComprasUI.desfazerTopoDoCartao(view);document.getElementById('sector-title').textContent=cfg.title;
 view.querySelectorAll('.financial-expand-all,.view-alphabetize,.location-tool,.panel>.head>.financial-list-summary').forEach(b=>b.remove());
 const shortcuts=view.querySelector('.shortcut-actions');
 for(const [label,path,open] of (cfg.flat?[]:[['Expandir todos os grupos','m5 9 7 7 7-7',true],['Recolher todos os grupos','m5 15 7-7 7 7',false]])){const b=button('',()=>{mode='grouped';display.value=mode;if(open)financialGroups[key].forEach(g=>expanded.add(g.id));else expanded.clear();render()},'shortcut-circle financial-expand-all');b.title=label;b.setAttribute('aria-label',label);b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';shortcuts.prepend(b)}
 const form=document.createElement('form');form.className='ti-group-form';const input=document.createElement('input');input.placeholder=cfg.flat?(key==='tipos-venda'?'Nome do Tipo de Venda':key==='bandeiras'?'Nome da Bandeira':'Nome da Operadora'):'Nome do grupo';input.setAttribute('aria-label',cfg.flat?(key==='tipos-venda'?'Nome do Tipo de Venda':key==='bandeiras'?'Nome da Bandeira':'Nome da Operadora'):'Nome do grupo');input.maxLength=120;input.required=true;
 const add=document.createElement('button');add.className=cfg.flat?'btn':'btn tree-add-solid';add.textContent=cfg.flat?'+ Adicionar tipo':'+ Novo grupo';add.type='button';form.append(add);add.onclick=()=>edit(null,null);form.onsubmit=e=>e.preventDefault();box.append(form);if(!cfg.flat){const audit=button('Histórico de transferências',()=>CicluzPreservation.history((financialGroups._transferHistory||[]).filter(r=>r.module===key)));form.append(audit)}
 const toolbar=document.createElement('div');toolbar.className='financial-list-controls';
 const sort=createAlphabetizeButton(()=>{manual=false;localStorage.setItem('cicluz-'+key+'-sort','name');render()});
 const display=document.createElement('select');display.className='account-sort';display.setAttribute('aria-label','Exibição');display.add(new Option('Lista completa','complete'));display.add(new Option('Grupos e subgrupos','grouped'));display.value=mode;display.onchange=()=>{mode=display.value;localStorage.setItem('cicluz-'+key+'-display',mode);render()};
 const search=document.createElement('input');search.type='search';search.className='account-sort';search.placeholder=cfg.flat?'Buscar '+cfg.singular:'Buscar grupo ou subgrupo';search.setAttribute('aria-label',search.placeholder);search.value=query;search.oninput=()=>{query=search.value;render()};mountAlphabetizeButton(view,sort);if(!cfg.flat)toolbar.append(display);toolbar.append(search);box.append(toolbar);
 const summary=document.createElement('p');summary.className='financial-list-summary';const grid=document.createElement('div');grid.className='record-grid financial-list';
 /* Padrão do Design System (Rodrigo, 11/12/2026): cabeçalho de ponta a ponta, cartão claro com o botão Novo em pílula e a contagem na ponta; a árvore num quadro próprio. A contagem sai do cabeçalho. */
 const UIg=window.CicluzComprasUI,ponta=UIg.pontaDaLista(0,''),sec=UIg.secao(cfg.title,undefined,ponta);sec.classList.add('secao-faixa');const novoRotulo=cfg.flat?(key==='tipos-venda'?'Novo Tipo de Venda':key==='bandeiras'?'Nova Bandeira':'Nova Operadora'):'Novo Grupo';sec.querySelector('.compras-secao-cab h3').replaceChildren(UIg.botaoTitulo(novoRotulo,novoRotulo,()=>edit(null,null)));const quadroLista=document.createElement('div');quadroLista.className='compras-lista';quadroLista.append(grid);sec.append(quadroLista);box.append(sec);UIg.topoDoCartao(box);
 const pintarPonta=()=>{const c=ponta.querySelector('.compras-contagem');const n=mode==='complete'&&groups0().length?grid.querySelectorAll('.account-list-row').length:groups0().length;c.textContent=String(n);c.title=summary.textContent;c.setAttribute('aria-label',summary.textContent)};const groups0=()=>financialGroups[key]||[];
 function render(){grid.replaceChildren();let shown=0;const q=normalized(query);let total=0;const groups=financialGroups[key]||[];for(const g of groups)total+=g.children.length+((g.directEntry||!g.children.length)?1:0);
 if(mode==='complete'){
  for(const group of ordered(groups)){
   if(!group.children.length||group.directEntry){const label=(cfg.code+' '+group.name).trim();if(normalized(label).includes(q)){grid.append(row(group,null,label));shown++}}
   for(const item of ordered(group.children)){const label=(cfg.code+' '+group.name).trim()+' - '+item.name;if(normalized(label).includes(q)){grid.append(row(item,group,label));shown++}}
  }
 }else{

  for(const group of ordered(groups)){
   if(!normalized(group.name).includes(q)&&!group.children.some(c=>normalized(c.name).includes(q)))continue;
   const wrap=document.createElement('div');wrap.className='financial-group';const header=row(group,null,cfg.code+' '+group.name);{const expand=button('',()=>{expanded.has(group.id)?expanded.delete(group.id):expanded.add(group.id);render()},'financial-expand');expand.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(expanded.has(group.id)||q?'m5 15 7-7 7 7':'m5 9 7 7 7-7')+'"/></svg>';expand.onclick=e=>{e.stopPropagation();expanded.has(group.id)?expanded.delete(group.id):expanded.add(group.id);render()};expand.setAttribute('aria-label','Subgrupos de '+group.name);expand.setAttribute('aria-expanded',String(expanded.has(group.id)||!!q));const amount=document.createElement('small');amount.className='financial-count';amount.textContent=itemCountLabel(group);amount.title='Total de itens em todos os níveis abaixo';header.querySelector('b').append(amount);header.classList.add('has-subgroup-toggle');header.insertBefore(expand,header.querySelector('.card-inherited-icon'))}wrap.append(header);
   if(expanded.has(group.id)||q){const children=document.createElement('div');children.className='financial-subgroups';for(const child of ordered(group.children)){if(!q||normalized(group.name).includes(q)||normalized(child.name).includes(q)){children.append(row(child,group,child.name));shown++}}wrap.append(children)}grid.append(wrap);
  }
 }
 summary.textContent=mode==='complete'?shown+' de '+total+(cfg.flat?' '+cfg.plural:' itens · '+groups.length+' grupos'):groups.length+' grupos · '+total+' itens na lista completa';
 if(!groups.length){summary.textContent=cfg.flat?'Nenhum registro cadastrado.':'Nenhum grupo cadastrado.'}else if(!grid.children.length){const p=document.createElement('p');p.textContent='Nenhum resultado encontrado.';grid.append(p)}pintarPonta();
 }
 function row(item,parent,label){const row=document.createElement('div');row.className='record section-card account-list-row';row.tabIndex=0;row.setAttribute('role','group');row.dataset.id=item.id;row.dataset.parentId=parent?.id||'';row.classList.toggle('account-inactive',item.active===false||parent?.active===false);row.style.setProperty('--card-color',cfg.flat?cfg.color:itemColor(item));row.style.setProperty('--item-color',itemColor(item));
 const handle=document.createElement('span');handle.className='account-move';handle.textContent='⠿';handle.title='Arrastar para organizar';handle.setAttribute('aria-label','Mover '+label);handle.style.touchAction='none';
 handle.onpointerdown=e=>{e.preventDefault();e.stopPropagation();handle.setPointerCapture(e.pointerId);row.classList.add('moving')};handle.onpointerup=e=>{row.classList.remove('moving');handle.releasePointerCapture(e.pointerId);const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-id]');const pool=parent?parent.children:financialGroups[key];const from=pool.indexOf(item),to=pool.findIndex(x=>x.id===target?.dataset.id);if(!target||target.dataset.parentId!==(parent?.id||'')||to<0||from===to||pool[to].active!==item.active)return;const prior=[...pool];const next=ordered(pool);const a=next.indexOf(item),b=next.findIndex(x=>x.id===target.dataset.id);next.splice(a,1);next.splice(b,0,item);pool.splice(0,pool.length,...next);if(!persistGroups()){pool.splice(0,pool.length,...prior);return}manual=true;localStorage.setItem('cicluz-'+key+'-sort','manual');render()};handle.onclick=e=>{e.preventDefault();e.stopPropagation()};
 enableContinuousReorder(handle,{item:()=>!parent&&mode==='grouped'?row.closest('.financial-group'):row,items:()=>{const source=!parent&&mode==='grouped'?[...grid.querySelectorAll(':scope>.financial-group')]:[...grid.querySelectorAll('[data-id]')].filter(r=>r.dataset.parentId===(parent?.id||''));return source.filter(n=>(n.matches('.account-list-row')?n:n.querySelector('.account-list-row')).classList.contains('account-inactive')===row.classList.contains('account-inactive'))},onCommit:()=>{const pool=parent?parent.children:financialGroups[key];const ids=[...grid.querySelectorAll('[data-id]')].filter(r=>r.dataset.parentId===(parent?.id||'')).map(r=>r.dataset.id);const positions=new Map(ids.map((id,i)=>[id,i]));const prior=[...pool];pool.sort((a,b)=>(positions.get(a.id)??9999)-(positions.get(b.id)??9999));if(!persistGroups())pool.splice(0,pool.length,...prior);manual=true;localStorage.setItem('cicluz-'+key+'-sort','manual');render()}});
 const badge=document.createElement('span');badge.className='card-inherited-icon';if(item.identityMode==='text'){badge.textContent=compactText(item.sigla||item.name);badge.classList.add('financial-text-badge')}else badge.innerHTML=iconMarkup(item);badge.style.setProperty('--icon-accent',itemColor(item));badge.style.setProperty('background','var(--icon-accent)','important');badge.classList.toggle('has-payment-logo',item.identityMode!=='text'&&!!selectedPaymentMark(item));if(badge.classList.contains('has-payment-logo'))badge.style.setProperty('--icon-accent','#fff');else if(key==='bandeiras')contornoDaBandeira(badge,itemColor(item));const name=document.createElement('b');name.textContent=formatName(label,parent);if(key==='bandeiras'&&item.saleTypeId){const linked=financialGroups['tipos-venda'].find(t=>t.id===item.saleTypeId);if(linked){const link=button('Tipo: '+formatFinancialName(linked.name).replace(/\([^)]*\)/g,m=>m.toUpperCase()),()=>showFinancialGroup('tipos-venda',undefined,linked.id),'sale-type-link');name.append(link)}}const state=document.createElement('span');state.className='account-list-state';state.textContent=item.active===false?'Inativo':'Ativo';const {arrow,actions}=createFinancialActions({label,container:grid,onEdit:()=>edit(item,parent),onDelete:()=>{if(cfg.flat){alert('Este cadastro possui vínculos próprios. Use a opção Inativo para preservar o histórico.');return}const candidates=[];for(const group of financialGroups[key]){if(!parent){if(group!==item&&group.active!==false)candidates.push({label:group.name,node:group})}else for(const child of group.children||[])if(child!==item&&child.active!==false&&group.active!==false)candidates.push({label:group.name+' / '+child.name,node:child})}CicluzPreservation.choose({name:item.name,candidates,onCommit:dest=>{const snapshot=structuredClone(financialGroups);const target=dest.node;const archive=CicluzPreservation.record(item,target,{module:key,parentId:parent?.id||null});if(!parent){target.children.push(...item.children);expanded.add(target.id)}const pool=parent?parent.children:financialGroups[key];pool.splice(pool.indexOf(item),1);(financialGroups._transferHistory||(financialGroups._transferHistory=[])).push(archive);if(!persistGroups()){financialGroups=snapshot;return false}render();return true}})}});
 row.append(handle,badge,name,state);if(!cfg.flat&&!parent){const addChild=button('+',()=>{expanded.add(item.id);edit(null,item)},'financial-add-child');addChild.title='Adicionar '+subWord;addChild.setAttribute('aria-label','Adicionar '+subWord+' em '+item.name);row.append(addChild)}if(!cfg.flat&&parent){const spacer=document.createElement('span');spacer.className='financial-expand-spacer';spacer.setAttribute('aria-hidden','true');row.insertBefore(spacer,badge)}row.append(arrow,actions);row.onclick=e=>{if(e.target.closest('button,.account-move'))return;if(!actions.hidden){actions.hidden=true;arrow.setAttribute('aria-expanded','false');return}edit(item,parent)};row.onkeydown=e=>{if(e.target===row&&e.key==='Enter'){e.preventDefault();edit(item,parent)}};return row}
 render();}
 function edit(item,parent,initial=''){
 setViewOriginColor(view,itemColor(item||parent));window.CicluzComprasUI.desfazerTopoDoCartao(view);
 box.replaceChildren();view.querySelectorAll('.financial-expand-all,.view-alphabetize,.location-tool').forEach(b=>b.remove());setSectorBack(list);document.getElementById('sector-title').textContent=cfg.flat?'Cadastro de '+cfg.singular:parent?'Cadastro do '+subWord:'Cadastro do grupo';
 const P=window.CicluzTransferencias.pecas,abreAoTocarT=P.abreAoTocarNaLinha,UXc=window.CicluzComprasUI;
 /* Padrão do cadastro (Design System, Rodrigo 11/12/2026): quadros do cadastro de cliente (compras-fieldset / compras-campo), nome dentro do quadro e escolhas na folha.
    As partes que usam as peças da Transferência (Identificador com a escolha do ícone, Taxas da bandeira, Máquinas e Custos da operadora) ficam num bloco .transferencia-tela próprio. */
 const quadroT=(...l)=>{const f=document.createElement('fieldset');f.className='compras-fieldset compras-largo';f.append(...l);return f};
 const secaoT=(titulo,q,...resto)=>{const frag=document.createDocumentFragment();if(q&&q.matches&&q.matches('fieldset.compras-fieldset')){if(titulo)q.prepend(Object.assign(document.createElement('legend'),{textContent:titulo}));frag.append(q,...resto)}else{const s=P.secao(titulo,...[q,...resto].filter(Boolean));s.classList.add('transferencia-tela','compras-largo');frag.append(s)}return frag};
 const linhaT=(rotulo,...controles)=>{const l=document.createElement('div');l.className='compras-campo';l.append(Object.assign(document.createElement('span'),{className:'compras-rotulo',textContent:rotulo}),...controles);return l};
 const linhaDeT=(rotulo,controle)=>UXc.campo(rotulo,controle);
  const form=document.createElement('form');form.className='account-editor compras-form';const pintarRotulos=UXc.rotuloNoCampo(form);const qDados=quadroT(),qIdent=P.quadro();form.append(secaoT(cfg.flat?'Dados de '+cfg.singular:parent?'Dados do '+subWord:'Dados do grupo',qDados),secaoT('Identificador',qIdent));
 const field=(text,control,alvo=qDados)=>{alvo.append((alvo.classList.contains('transferencia-quadro')?P.linhaDe:linhaDeT)(text,control));return control};
 // Escolhas que abrem na linha, no padrão do Cargo (Rodrigo, 28/11/2026): o selo e a cor de cada cadastro; despesas em níveis (grupo › subgrupos).
 const seloDe=(it,kind)=>it.identityMode==='text'?{sigla:compactText(it.sigla||it.name)}:{html:iconMarkup(it,kind)};const corDe=(it,kind)=>/^#[0-9a-f]{6}$/i.test(it?.color||'')?it.color:groupConfig[kind].color;
 const itensDespesa=atual=>financialGroups.despesas.filter(g=>g.active!==false||g.id===atual||(g.children||[]).some(c=>c.id===atual)).map(g=>{const subs=(g.children||[]).filter(c=>(g.active!==false&&c.active!==false)||c.id===atual);return {id:g.id,nome:'DES - '+formatName(g.name),detalhe:g.active===false?'Inativo':subs.length===1?'1 subgrupo':subs.length+' subgrupos',...seloDe(g,'despesas'),cor:corDe(g,'despesas'),filhos:subs.map(c=>({id:c.id,nome:formatName(c.name),detalhe:'DES - '+formatName(g.name)+(c.active===false||g.active===false?' · Inativo':''),...seloDe(c,'despesas'),cor:corDe(c,'despesas')}))}});
 const name=field(cfg.flat?(key==='tipos-venda'?'Nome do Tipo de Venda':key==='bandeiras'?'Nome da Bandeira':'Nome da Operadora'):parent?'Nome do '+subWord:'Nome do grupo',document.createElement('input'));name.required=true;name.maxLength=120;name.value=formatName(item?.name||initial,parent);qDados.lastChild.querySelector('.compras-rotulo').append(' *');
 const doc=key==='computadores'?document.createElement('select'):field('Referência documental',document.createElement('select'));for(const value of ['','DOC/F','DOC/NF','DOC/F/NF'])doc.add(new Option(value||'Nenhuma',value));doc.value=item?.document||'';if(key!=='computadores')doc.closest('.compras-campo').dataset.iconeDe='Nome';
 let valueKind;if(['despesas','mercadorias','retiradas'].includes(key)){valueKind=field('Referência de Custo',document.createElement('select'));for(const [value,label] of groupValueKinds(cfg.code))valueKind.add(new Option(label,value));valueKind.value=groupValueKinds(cfg.code).some(([value])=>value===item?.valueKind)?item.valueKind:''}
 let applySubs=new Set();if(valueKind&&!parent&&window.CicluzComprasUI){const U=window.CicluzComprasUI,subs=item?.children||[],kindLabel=v=>(groupValueKinds(cfg.code).find(([k])=>k===v)||['',''])[1],pending=()=>subs.filter(s=>s.valueKind!==valueKind.value);const refNote=document.createElement('small');refNote.className='profiles-note';refNote.setAttribute('role','status');
 const refButton=((rot,fn)=>{const b=document.createElement('button');b.type='button';b.className='shortcut-circle compras-redondo';b.title=rot;b.setAttribute('aria-label',rot);b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';b.onclick=fn;return b})('Aplicar esta Referência de Custo a subgrupos deste grupo',()=>U.seletorDeItens({titulo:'Aplicar a Referência de Custo aos subgrupos',rotuloBusca:'Buscar subgrupo',itens:subs.map(s=>({id:s.id,rotulo:formatName(s.name)+(s.active===false?' (inativo)':''),busca:s.name,travado:s.valueKind===valueKind.value,dica:s.valueKind===valueKind.value?'Já tem esta Referência de Custo.':s.valueKind?'Hoje: '+kindLabel(s.valueKind):'Sem Referência de Custo hoje.'})),marcados:applySubs,limite:Infinity,cor:cfg.color,corTexto:document.querySelector('#sector-view .panel')?.style.getPropertyValue('--panel-text')||undefined,aoConfirmar:escolha=>{applySubs=new Set([...escolha].filter(id=>pending().some(s=>s.id===id)));syncSubs()}}));
 const syncSubs=()=>{const open=pending();applySubs=valueKind.value?new Set([...applySubs].filter(id=>open.some(s=>s.id===id))):new Set();const why=!subs.length?'Este grupo ainda não tem subgrupos.':!valueKind.value?'Escolha antes a Referência de Custo.':!open.length?'Todos os subgrupos já têm esta Referência de Custo.':'';refButton.disabled=Boolean(why);const tip=why||'Aplicar esta Referência de Custo a subgrupos deste grupo';refButton.title=tip;refButton.setAttribute('aria-label',why?'Subgrupos: '+why:tip);refNote.textContent=why||(applySubs.size?applySubs.size+(applySubs.size===1?' subgrupo receberá':' subgrupos receberão')+' esta Referência ao salvar.':open.length+(open.length===1?' subgrupo pode receber':' subgrupos podem receber')+' esta Referência.')};
 valueKind.addEventListener('change',syncSubs);const linhaRef=linhaT('Aplicar aos subgrupos',Object.assign(document.createElement('span'),{className:'compras-campo-valor'}),refButton);valueKind.closest('.compras-campo').after(linhaRef);U.notaNaLinha(linhaRef,refNote);syncSubs();form.applySubsIds=()=>applySubs}
 let saleType;if(key==='bandeiras'){saleType=window.CicluzComprasUI.escolhaNaLinha({rotulo:'Tipo de Venda *',obrigatorio:true,valor:item?.saleTypeId||'',textoVazio:'Selecione o tipo de venda',rotuloBusca:'Buscar tipo de venda',vazio:'Nenhum tipo de venda cadastrado.',itens:()=>financialGroups['tipos-venda'].filter(type=>type.active!==false||type.id===item?.saleTypeId).map(type=>({id:type.id,nome:formatFinancialName(type.name).replace(/^([a-z])(?= -)/i,m=>m.toUpperCase()).replace(/\([^)]*\)/g,m=>m.toUpperCase()),detalhe:type.active===false?'Inativo':'',...seloDe(type,'tipos-venda'),cor:corDe(type,'tipos-venda')}))});qDados.append(saleType);const atalho=document.createElement('button');atalho.type='button';atalho.className='shortcut-circle compras-redondo';atalho.title='Atalho';atalho.setAttribute('aria-label','Atalho: abrir o Tipo de Venda escolhido');atalho.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';atalho.onclick=()=>{if(!saleType.value){saleType.reportValidity();return}showFinancialGroup('tipos-venda',undefined,saleType.value)};saleType.closest('.compras-campo').append(atalho)}
 // RET › INVESTIMENTO › subgrupo (P-65, 29/11/2026): se o grupo é usado no cadastro de RET - Patrimônios (os de material não são: classificam o gasto, não viram bem).
 let usaPat;if(key==='retiradas'&&parent?.id==='ret-g0'){let usa=item?item.usaPatrimonio!==false:true;const usaLinha=document.createElement('div');usaLinha.className='account-status-row';const usaChave=button('',()=>{usa=!usa;pintarUsa()},'account-status-switch');usaChave.setAttribute('role','switch');usaChave.setAttribute('aria-label','Usa no patrimônio');usaChave.append(document.createElement('span'));const usaTexto=document.createElement('span');usaTexto.className='account-status-text';function pintarUsa(){usaChave.setAttribute('aria-checked',String(usa));usaTexto.textContent=usa?'Sim':'Não'}pintarUsa();usaLinha.append(usaChave,usaTexto);usaChave.title='Sim: o subgrupo e os tipos dele aparecem no cadastro de RET - Patrimônios. Não: só classifica o gasto (ex.: material elétrico).';qDados.append(linhaT('Usa no patrimônio?',usaLinha));usaPat={get ativo(){return usa}}}
 let purpose;if(key==='mercadorias'){purpose=field('Finalidade da mercadoria',document.createElement('select'));for(const value of ['','VENDA','TRANSFORMAÇÃO'])purpose.add(new Option(value||'Nenhuma',value));purpose.value=item?.purpose||''}
 const statusWrap=document.createElement('div');statusWrap.className='account-status';const statusTitle=document.createElement('span');statusTitle.textContent=cfg.flat?(key==='tipos-venda'?'Situação do Tipo de Venda':key==='bandeiras'?'Situação da Bandeira':'Situação da Operadora'):parent?'Situação do '+subWord:'Situação do grupo';const switchRow=document.createElement('div');switchRow.className='account-status-row';let active=item?.active!==false;const toggle=button('',()=>{active=!active;refreshStatus()},'account-status-switch');toggle.setAttribute('role','switch');toggle.setAttribute('aria-label','Ativar ou inativar');toggle.append(document.createElement('span'));const state=document.createElement('span');state.className='account-status-text';function refreshStatus(){toggle.setAttribute('aria-checked',String(active));state.textContent=active?'Ativo':'Inativo'}refreshStatus();name.closest('.compras-campo').dataset.iconeDe=statusTitle.textContent;switchRow.append(toggle,state);qDados.append(linhaT(statusTitle.textContent,switchRow));
 // VND - Grupos de Vendas › subgrupo (24/11/2026): o computador (vínculo pelo id, de VND - Computadores) e o horário inicial e final (campo de hora do sistema).
 // Equipamento (P-64 E2, 29/11/2026): sai a linha Computador dos dados (o computerId já gravado fica guardado até a E4); o subgrupo se liga a um
 // bem de RET - Patrimônios (patrimonioId) num bloco próprio depois do Horário, e o "Nome da máquina" é o do próprio bem (ponte: editar aqui grava no bem).
 let horario,equip,nomeMaq,nomeHist,cegoSub;if(key==='vendas'&&parent){
  // Horário de funcionamento (Rodrigo, 29/11/2026, P-64 E1): sai o Horário inicial / final do subgrupo; o subgrupo se liga a um horário de
  // VND - Horário de Funcionamento pelo id, num bloco próprio depois do Identificador. Sem horário cadastrado (ou para criar outro), o botão
  // "Novo horário" abre o cadastro por cima e volta com o horário já escolhido. O início / fim antigos ficam gravados (nada se perde) até a E4.
  const HF=window.CicluzHorarioFuncionamento,UX=window.CicluzComprasUI;const resumoH=h=>(h.faixas||[]).map(f=>HF.textoDaFaixa(f)).join(' · ');
  horario=UX.escolhaNaLinha({rotulo:'Horário de funcionamento',valor:item?.horarioId||'',textoVazio:'Selecione o horário',rotuloBusca:'Buscar horário',vazio:'Nenhum horário cadastrado em VND - Horário de Funcionamento.',itens:()=>(HF?HF.itens():[]).filter(h=>h.ativo!==false||h.id===item?.horarioId).map(h=>({id:h.id,nome:h.nome,detalhe:(h.ativo===false?'Inativo · ':'')+resumoH(h),html:HF.selo(h),cor:cfg.color}))});
  // Ordem do quadro (Washington, 01/12/2026): o botão Novo horário primeiro, depois o horário escolhido e, embaixo, as faixas dele em cartões (nome, dias, Abre às, Fecha às).
  const qHorario=quadroT();
  if(HF&&HF.novo){const linhaNovo=document.createElement('div');linhaNovo.className='compras-form-rodape compras-item-acoes';const bNovo=UX.botaoAdicionarItem('Novo horário',()=>HF.novo(h=>{if(h)horario.value=h.id}));linhaNovo.append(bNovo);qHorario.append(linhaNovo)}
  qHorario.append(horario);UX.notaNaLinha(horario,Object.assign(document.createElement('small'),{className:'profiles-note',textContent:'Este horário vale para a Abertura de Caixa. Os caixas PDV nascem com as faixas de Seg a Sex, Sáb e Feriado copiadas de Horários Empresa; para mudar, edite o horário aqui. Sem horário escolhido, vale o de Configurações › Empresa › Horários Empresa para o dia da semana.'}));
  const faixasBox=document.createElement('div');const pintarFaixas=()=>{faixasBox.replaceChildren();const hx=HF?HF.itens().find(x=>x.id===horario.value):null;if(hx&&HF.cartoesDasFaixas)faixasBox.append(HF.cartoesDasFaixas(hx))};horario.addEventListener('change',pintarFaixas);pintarFaixas();
  form.append(secaoT('Horário de funcionamento',qHorario,faixasBox));
  const SV=window.CicluzProducaoServico;
  equip=UX.escolhaNaLinha({rotulo:'Equipamento (patrimônio)',valor:item?.patrimonioId||'',textoVazio:'Selecione o bem',rotuloBusca:'Buscar bem',vazio:'Nenhum bem cadastrado em RET - Patrimônios.',itens:()=>(SV?SV.bensParaEquipamento(item?.patrimonioId):[]).map(b=>({id:b.id,nome:b.nome,detalhe:[b.ativo?'':'Inativo',b.tipo,b.nomeMaquina||'Sem nome da máquina'].filter(Boolean).join(' · '),sigla:'RET',cor:'#2563eb'}))});
  nomeMaq=document.createElement('input');nomeMaq.type='text';nomeMaq.maxLength=60;nomeMaq.placeholder='Ex.: TNP-PC-CXPDV-1';nomeMaq.dataset.textoLivre='1';nomeMaq.value=SV&&item?.patrimonioId?SV.nomeDaMaquina(item.patrimonioId):'';
  const qEquip=quadroT();qEquip.append(equip);/* 09/12/2026 (Patrimônio, parte 6): "Novo bem" abre o formulário novo numa aba (/novo/patrimonios/novo?janela=1); ao salvar, a aba avisa esta janela (postMessage, mesma origem) e fecha; aqui os bens são relidos e o novo já fica escolhido, sem perder o que está sendo preenchido. */{const linhaNovoBem=document.createElement('div');linhaNovoBem.className='compras-form-rodape compras-item-acoes';linhaNovoBem.append(UX.botaoAdicionarItem('Novo bem',()=>{const aba=window.open('/novo/patrimonios/novo?janela=1','_blank');const UI=window.CicluzComprasUI;if(!aba){if(UI&&UI.avisar)UI.avisar('O navegador bloqueou a aba do cadastro do bem. Permita abrir janelas e tente de novo.');return}const aoMsg=async(e)=>{if(e.origin!==location.origin||!e.data||e.data.tipo!=='cicluz-bem-salvo')return;window.removeEventListener('message',aoMsg);try{if(window.CicluzPatrimonioApi)await window.CicluzPatrimonioApi.atualizar()}catch(_){}equip.value=e.data.id;if(UI&&UI.avisar)UI.avisar('Bem cadastrado e escolhido.')};window.addEventListener('message',aoMsg)}));qEquip.append(linhaNovoBem)}const linhaMaq=field('Nome da máquina',nomeMaq,qEquip).closest('.compras-campo');
  const VD=window.CicluzVendasPdvDados;const nomesDaApi=()=>[...new Map(((VD&&VD.estado&&VD.estado.opcoes&&VD.estado.opcoes.pdvs)||[]).map(p=>[String(p.nome||'').trim(),p])).entries()].filter(([n])=>n).sort((a,c)=>a[0].localeCompare(c[0],'pt-BR'));nomeHist=UX.escolhaNaLinha({rotulo:'Nome histórico da máquina',valor:item?.nomeHistorico||'',textoVazio:'Igual ao nome atual',rotuloBusca:'Buscar nome',vazio:'A API de vendas ainda não trouxe nomes de máquina.',itens:()=>{const base=[{id:'--',nome:'Igual ao nome atual',detalhe:'Sem nome histórico'}];const nomes=nomesDaApi();const atualH=item?.nomeHistorico||'';if(atualH&&!nomes.some(([n])=>n===atualH))base.push({id:atualH,nome:atualH,detalhe:'Não aparece nas vendas lidas'});return base.concat(nomes.map(([n,p])=>({id:n,nome:n,detalhe:p&&p.ativo===false?'Inativo nas vendas':'Aparece nas vendas'})))}});if(VD&&VD.carregarOpcoes&&!(VD.estado.opcoes.pdvs||[]).length)VD.carregarOpcoes().catch(()=>{});qEquip.append(nomeHist);const linhaHist=nomeHist;const pintarEquip=()=>{linhaMaq.hidden=!equip.value;nomeMaq.disabled=!equip.value;linhaHist.hidden=!equip.value};equip.addEventListener('change',()=>{nomeMaq.value=SV?SV.nomeDaMaquina(equip.value):'';nomeMaq.setCustomValidity('');pintarEquip()});pintarEquip();
  form.append(secaoT('Dados do equipamento',qEquip));{let cego=item?item.aCegas!==false:true;const cegoLinha=document.createElement('div');cegoLinha.className='account-status-row';const cegoChave=button('',()=>{cego=!cego;pintarCego()},'account-status-switch');cegoChave.setAttribute('role','switch');cegoChave.setAttribute('aria-label','Fechamento às cegas');cegoChave.append(document.createElement('span'));const cegoTexto=document.createElement('span');cegoTexto.className='account-status-text';function pintarCego(){cegoChave.setAttribute('aria-checked',String(cego));cegoTexto.textContent=cego?'Às cegas':'Normal'}pintarCego();cegoLinha.append(cegoChave,cegoTexto);cegoChave.title='Às cegas: o operador não vê o saldo esperado nem a DRE do caixa até o fechamento. Normal: o operador vê todas as informações do caixa.';const qFech=quadroT();qFech.append(linhaT('Fechamento às cegas?',cegoLinha));form.append(secaoT('Fechamento do caixa',qFech));cegoSub={get ativo(){return cego}}}}
 let chosen=item?.icon||0;const iconLabel=document.createElement('div');iconLabel.className='account-field-group';iconLabel.textContent=cfg.flat?(key==='tipos-venda'?'Ícone do Tipo de Venda':key==='bandeiras'?'Ícone da Bandeira':'Ícone da Operadora'):parent?'Ícone do '+subWord:'Ícone do grupo';const choices=document.createElement('div');choices.className='account-icon-options';iconLabel.append(choices);
 const preview=document.createElement('div');preview.className='icon-live-preview';const badge=document.createElement('span');badge.className='icon-live-badge';badge.style.setProperty('--icon-accent',cfg.color);badge.style.background='var(--theme-surface,#fff)';badge.style.color=cfg.color;const previewName=document.createElement('b');preview.append(badge,previewName);
 let identityMode,shortCode,chosenColor;{identityMode=field('Tipo',document.createElement('select'),qIdent);identityMode.closest('.transferencia-linha').dataset.iconeDe='Identificador';identityMode.add(new Option('Ícone','icon'));identityMode.add(new Option('3 caracteres','text'));identityMode.value=item?.identityMode||'icon';identityMode.setAttribute('aria-label','Identificador');shortCode=field('Caracteres *',document.createElement('input'),qIdent);shortCode.placeholder='Até 3';shortCode.closest('.transferencia-linha').dataset.iconeDe='Identificador';shortCode.value=item?.sigla||compactText(item?.name||'');shortCode.setAttribute('aria-label','3 caracteres');shortCode.oninput=()=>{shortCode.value=compactText(shortCode.value);refresh()};chosenColor=document.createElement('input');chosenColor.type='color';chosenColor.value=itemColor(item);chosenColor.setAttribute('aria-label','Cor do item');chosenColor.oninput=refresh;identityMode.onchange=refresh}const buttons=[];function refresh(){if(identityMode){const linhaSigla=shortCode.closest('.transferencia-linha');if(identityMode.value==='text'){preview.after(linhaSigla);window.CicluzComprasUI&&CicluzComprasUI.iconarLinhas(qIdent)}else linhaSigla.remove();shortCode.required=identityMode.value==='text';iconLabel.hidden=identityMode.value==='text';blocoIcone.hidden=identityMode.value==='text';badge.style.setProperty('--icon-accent',chosenColor.value);badge.style.background='var(--theme-surface,#fff)';badge.style.color=chosenColor.value}badge.classList.toggle('financial-text-badge',identityMode?.value==='text');if(identityMode?.value==='text')badge.textContent=compactText(shortCode.value)||'—';else badge.innerHTML=iconMarkup({icon:chosen,name:name.value});badge.classList.toggle('has-payment-logo',!!selectedPaymentMark({icon:chosen,name:name.value}));badge.classList.remove('icone-contorno');if(badge.classList.contains('has-payment-logo'))badge.style.setProperty('--icon-accent','#fff');else if(key==='bandeiras')contornoDaBandeira(badge,chosenColor.value);else if(identityMode)badge.style.setProperty('--icon-accent',chosenColor.value);previewName.textContent=formatName(name.value,parent)||'Nome do grupo';buttons.forEach((b,i)=>{const selected=String(chosen)===String(b.dataset.operatorMark||b.dataset.libraryIcon||i);b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))})}
 (key==='computadores'?(o=>[o[0],...computerIcons,...o.slice(1)]):(o=>o))([...groupIcons.map((path,id)=>({path,id,label:groupIconLabels[id]})),...CicluzIconLibrary.custom.map(item=>({path:item.path,id:item.id,label:item.label}))]).forEach(({path,id:i,label})=>{const b=button('',()=>{chosen=i;refresh()},'account-icon-dot');b.title=label;b.dataset.libraryIcon=String(i);b.setAttribute('aria-label',b.title);b.innerHTML='<span style="display:inline-flex;width:18px;height:18px">'+iconMarkup({icon:i,name:name.value})+'</span>';buttons.push(b);choices.append(b)});
 if(key==='operadoras'){for(const [label,mark] of Object.entries(paymentOperatorPrefixes)){const b=button('',()=>{chosen='operator:'+mark;refresh()},'account-icon-dot');b.dataset.operatorMark='operator:'+mark;b.title=formatFinancialName(label);b.setAttribute('aria-label','Logomarca '+b.title);b.innerHTML='<span style="display:inline-flex;width:24px;height:24px"><img class="payment-logo" alt="" src="'+paymentMarks[mark]+'"></span>';buttons.push(b);choices.append(b)}}
 const pick=document.createElement('div');pick.className='identity-pick';pick.append(iconLabel);const blocoIcone=document.createElement('div');blocoIcone.className='transferencia-bloco';blocoIcone.append(pick);qIdent.append(blocoIcone);
 const bibliotecaFora=document.createElement('div');bibliotecaFora.className='account-biblioteca-fora';qIdent.append(bibliotecaFora);/* dentro do quadro do Identificador, nas últimas linhas (Rodrigo, 29/11/2026) */const more=document.createElement('details');more.className='identity-advanced';more.cicluzForaDoQuadro=bibliotecaFora;more.cicluzImport=item=>{groupIcons[item.id]=item.path;chosen=item.id;refresh()};const moreTitle=document.createElement('summary');moreTitle.textContent='Mais ícones';const extra=document.createElement('div');extra.className='account-icon-options';buttons.filter((b,i)=>i>=6&&!b.dataset.operatorMark).forEach(b=>extra.append(b));more.append(moreTitle,extra);choices.append(more);preview.className='transferencia-linha account-previa';badge.classList.add('compras-campo-icone','account-previa-icone');previewName.className='transferencia-linha-rotulo';identityMode.closest('.transferencia-linha').after(preview);if(parent){const context=document.createElement('p');context.className='financial-parent-context';context.textContent='Grupo: '+formatName(parent.name);form.append(context)}
 let readOperatorFees=()=>null;let readBrandFees=()=>null;let readBrandCopies=()=>[];let erroTaxas=null;
 if(key==='operadoras'){
 // As taxas saíram da operadora (Rodrigo, 28/11/2026): ficam na bandeira (VND - Tipos de Bandeiras Cartões), ligadas às operadoras. Aqui fica só o texto
 // dos custos fixos; o que já estava gravado em fees (brands, brandStatus) continua guardado como está (a migração copiou para as bandeiras).
 const notes=document.createElement('textarea');notes.value=item?.fees?.overhead||'';form.textoCustos=notes;
 readOperatorFees=()=>({...(item?.fees||{}),overhead:notes.value});
 }
 if(key==='bandeiras'){
 /* TAXAS DENTRO DA BANDEIRA (Rodrigo, 28/11/2026 — supera as taxas por bandeira dentro da operadora): o cadastro da bandeira tem Dados, Identificador e
    Taxas. Cada taxa (vigência/condição) tem os mesmos campos de antes e, no bloco Associações, UMA OU MAIS operadoras (VND - Tipos de Operadoras
    Cartões), o Grupo de Despesa e o Grupo de Contas. Cada taxa tem a sua chave Ativa / Inativa, manual, que só liga com tudo preenchido: todos os
    campos menos Fim e Observações; Parcelas de / até só no crédito parcelado; Taxa e Periodicidade da antecipação só com "Taxa separada"; "Não
    configurada" e Grupo de Contas "Nenhum" contam como vazio; zero vale (isento); ao menos uma operadora. Vigência e parcelas cruzadas na mesma
    modalidade só são conflito entre taxas com operadora em comum. Gravado em bandeira.taxas (campo novo e opcional). */
 const UX=window.CicluzComprasUI,linhaR=P.linha,linhaDeR=P.linhaDe,quadroR=P.quadro,abreR=abreAoTocarT;
 const PARCELADO=['Crédito parcelado lojista','Crédito parcelado emissor'];
 const semValor=v=>v===undefined||v===null||String(v).trim()===''||v==='Selecione';
 const faltaNaTaxa=v=>{const f=[];if(!(v.operadoraIds||[]).length)f.push(groupConfig.operadoras.title);for(const [k,n] of [['start','Início da vigência'],['mode','Modalidade'],['mdr','Taxa administrativa / MDR'],['fixed','Tarifa por transação'],['advanceMode','Antecipação'],['days','Prazo de recebimento'],['dayKind','Contagem do prazo'],['expenseId',groupConfig.despesas.title],['accountGroup',groupConfig.contas.title]])if(semValor(v[k])||(k==='advanceMode'&&v[k]==='Não configurada'))f.push(n);if(PARCELADO.includes(v.mode)){if(semValor(v.from))f.push('Parcelas de');if(semValor(v.to))f.push('Parcelas até')}if(v.advanceMode==='Taxa separada'){if(semValor(v.advance))f.push('Taxa de antecipação');if(semValor(v.period))f.push('Periodicidade da antecipação')}return f};
 // Operadora sem ícone próprio: a maquininha do menu (a mesma da lista de operadoras), não o ícone desta tela.
 const maqIcone=typeof telaIcone!=='undefined'&&typeof iconeP==='function'?'<svg viewBox="0 0 24 24">'+iconeP(telaIcone.maquininha)()+'</svg>':undefined;
 const rows=[];const rules=document.createElement('div');rules.className='fee-brand-regras';
 erroTaxas=document.createElement('p');erroTaxas.className='profiles-error';erroTaxas.setAttribute('role','alert');
 const acoesRegra=UX.acoesDaLista({adicionar:'Adicionar taxa',excluir:'Excluir taxa',aoAdicionar:()=>addRule()});
 function addRule(data={}){
 const row=quadroR();row.classList.add('fee-rule-quadro');const controls={};
 const input=(label,key,type='text',options)=>{if(type==='date'){const d=UX.campoData({valor:data[key]||'',rotulo:label});row.append(abreR(linhaR(label,d.caixa,d.painel),d.input,d.painel));controls[key]={get value(){return d.valor()},focus:()=>d.input.focus(),closest:sel=>d.input.closest(sel)};return controls[key]}if(options){const v0=data[key]==='Selecione'?'':(data[key]??'');const op=options.filter(v=>v!=='Selecione');const c=UX.escolhaNaLinha({rotulo:label,modelo:'transferencia',valor:v0,textoVazio:'Selecione',rotuloBusca:'Buscar '+label.toLowerCase(),itens:()=>[...op,...(v0&&!op.includes(v0)?[v0]:[])].map(v=>({id:v,nome:v}))});row.append(c);controls[key]=c;return c}const c=document.createElement('input');c.type=type;if(key==='fixed'){c.dataset.money='true';c.placeholder='R$ 0,00'}c.value=data[key]??'';if(type==='number'){c.min='0';c.step=['from','to','days'].includes(key)?'1':'0.0001';if(['mdr','advance'].includes(key))c.max='100'}row.append(linhaDeR(label,c));controls[key]=c;return c};
 input('Início da vigência *','start','date');input('Fim da vigência','end','date');
 input('Modalidade','mode','text',['Selecione','Débito','Crédito à vista','Crédito parcelado lojista','Crédito parcelado emissor','Voucher / Benefícios','Pix','Dinheiro','Outra']);
 input('Parcelas de','from','number');input('Parcelas até','to','number');input('Taxa administrativa / MDR (%)','mdr','number');input('Tarifa por transação (R$)','fixed','number');
 input('Antecipação','advanceMode','text',['Não configurada','Sem antecipação','Taxa separada','Incluída na taxa administrativa']);input('Taxa de antecipação (%)','advance','number');input('Periodicidade da antecipação','period','text',['Selecione','Ao dia','Ao mês','Por operação']);input('Prazo de recebimento (dias)','days','number');input('Contagem do prazo','dayKind','text',['Selecione','Dias úteis','Dias corridos']);input('Observações / condições do contrato','notes');for(const [k,ic] of [['mode','Cartão'],['from','Quantidade'],['to','Quantidade'],['advanceMode','Tipo'],['period','Frequência'],['dayKind','Dias']]){const c=controls[k];(c.matches?.('.transferencia-linha')?c:c.closest?.('.transferencia-linha')).dataset.iconeDe=ic}
 const expense=UX.escolhaNaLinha({rotulo:'Grupo de Despesa *',modelo:'transferencia',obrigatorio:true,valor:data.expenseId||'',itens:()=>itensDespesa(data.expenseId),textoVazio:'Selecione o grupo ou subgrupo de despesa',rotuloBusca:'Buscar grupo ou subgrupo',vazio:'Nenhum grupo de despesa cadastrado.'});controls.expenseId=expense;
 const account=UX.escolhaNaLinha({rotulo:'Grupo de Contas',modelo:'transferencia',valor:data.accountGroup||'',rotuloBusca:'Buscar grupo de contas',itens:()=>[{id:'',nome:'Nenhum',sigla:'—',cor:groupConfig.contas.color},...contasAtivas(data.accountGroup).map(n=>({id:n,nome:formatFinancialName(n),detalhe:accountDetails[n]?.status==='INATIVA'?'Inativa':'',sigla:'CNT',cor:groupConfig.contas.color}))]});controls.accountGroup=account;const linhaConta=account;UX.notaNaLinha(linhaConta,Object.assign(document.createElement('small'),{textContent:'Transferências Automáticas'}));
 // Situação da taxa: a primeira linha do quadro.
 const qs=UX.quadroSituacao('Situação da taxa',data.ativa===true,{textos:['Ativa','Inativa'],aoMudar:()=>conferir()});const linhaSit=linhaR('Situação da taxa',qs.querySelector('.account-status-row'));linhaSit.dataset.iconeDe='Situação';
 const aviso=document.createElement('small');aviso.className='profiles-error fee-taxa-aviso';row.prepend(linhaSit);
 // A nota de aviso só entra na linha quando há o que avisar (vazia, ela aumentava a linha).
 const avisar=t=>{aviso.textContent=t;if(t&&!aviso.isConnected)UX.notaNaLinha(linhaSit,aviso);else if(!t&&aviso.isConnected){aviso.remove();linhaSit.classList.remove('compras-linha-com-nota')}};
 /* Vincular a outras bandeiras (Rodrigo, 29/11/2026): com Sim, o bloco Associações ganha a escolha das bandeiras (uma ou mais) e, ao salvar,
    a taxa é COPIADA para cada bandeira escolhida — cópia independente, editada depois na própria bandeira, com a sua chave Ativa / Inativa
    (começa igual à desta). A escolha não fica gravada nesta taxa. */
 const qv=UX.quadroSituacao('Vincular a outras bandeiras',false,{textos:['Sim','Não'],aoMudar:()=>pintarVinculo()});const linhaVinc=linhaR('Vincular a outras bandeiras',qv.querySelector('.account-status-row'));row.append(linhaVinc);UX.notaNaLinha(linhaVinc,Object.assign(document.createElement('small'),{textContent:'Com Sim, ao salvar, esta taxa é copiada para as bandeiras escolhidas em Associações. Cada cópia é editada depois na própria bandeira.'}));
 UX.iconarLinhas(row);
 const ops=UX.escolhaNaLinha({rotulo:groupConfig.operadoras.title,modelo:'transferencia',varios:true,valor:data.operadoraIds||[],textoVazio:'Selecione uma ou mais operadoras',rotuloBusca:'Buscar operadora',vazio:'Nenhuma operadora cadastrada.',itens:()=>(financialGroups.operadoras||[]).filter(o=>o.active!==false||(data.operadoraIds||[]).includes(o.id)).map(o=>({id:o.id,nome:formatName(o.name),detalhe:o.active===false?'Inativa':'',...(o.identityMode==='text'?{sigla:compactText(o.sigla||o.name)}:{html:iconMarkup(o,'operadoras',maqIcone)}),cor:corDe(o,'operadoras')}))});controls.operadoraIds=ops;
 const outrasBandeiras=UX.escolhaNaLinha({rotulo:groupConfig.bandeiras.title,modelo:'transferencia',varios:true,valor:[],textoVazio:'Selecione uma ou mais bandeiras',rotuloBusca:'Buscar bandeira',vazio:'Nenhuma outra bandeira cadastrada.',itens:()=>(financialGroups.bandeiras||[]).filter(b=>b!==item).map(b=>({id:b.id,nome:formatName(b.name),detalhe:b.active===false?'Inativa':'',...seloDe(b,'bandeiras'),cor:corDe(b,'bandeiras')}))});
 const assocDe=(k,no,obrigatorio,sigla)=>({no,cor:groupConfig[k].color,sigla:sigla||groupConfig[k].code,nome:groupConfig[k].title,obrigatorio});
 const assoc=UX.blocoAssociacoes(assocDe('bandeiras',outrasBandeiras,false,'VND'),assocDe('operadoras',ops,false,'VND'),assocDe('despesas',expense,true),assocDe('contas',linhaConta,false)); // com Vincular = Sim, as bandeiras vêm primeiro (Rodrigo, 29/11/2026)
 const pintarVinculo=()=>{outrasBandeiras.style.display=qv.ativo?'':'none'};pintarVinculo();
 const entry={row,controls,copiarPara:()=>qv.ativo?outrasBandeiras.value:null,read:()=>({...Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,k==='operadoraIds'?c.value:k==='fixed'&&c.value.includes('R$')?String(CicluzFieldRules.moneyNumber(c.value)):c.value])),ativa:qs.ativo})};
 // Com a chave ligada, um campo que se esvazie desliga a taxa na hora e diz o que falta.
 const conferir=()=>{if(!qs.ativo){avisar('');return}const f=faltaNaTaxa(entry.read());if(f.length){qs.ativo=false;avisar('Para ficar Ativa, falta: '+f.join(', ')+'.')}else avisar('')};
 for(const q of [row,assoc.quadro]){q.addEventListener('change',conferir);q.addEventListener('input',conferir)}
 // Excluir · Adicionar taxa dentro do quadro das Associações, na última linha (29/11/2026, Rodrigo).
 rows.push(entry);rules.append(row,assoc.titulo,assoc.quadro);assoc.quadro.append(acoesRegra.item({aoExcluir:()=>{row.remove();assoc.titulo.remove();assoc.quadro.remove();const i=rows.indexOf(entry);if(i>=0)rows.splice(i,1)}}));
 }
 for(const t of item?.taxas||[])addRule(t);
 const ajudaTaxas=document.createElement('p');ajudaTaxas.className='profiles-note';ajudaTaxas.textContent='Cada taxa vale para as operadoras escolhidas em Associações. Campos vazios significam não informado; zero significa isento. Adicione outra taxa para preservar o histórico.';
 form.append(secaoT('Taxas',ajudaTaxas,rules,acoesRegra.vazio),erroTaxas);
 // Mesma modalidade, operadora em comum, parcelas e vigências cruzadas: conflito (vale também para a cópia na outra bandeira).
 const sobrepoe=(x,v)=>x.mode===v.mode&&(x.operadoraIds||[]).some(id=>(v.operadoraIds||[]).includes(id))&&Number(x.from||1)<=Number(v.to||1)&&Number(v.from||1)<=Number(x.to||1)&&x.start<=(v.end||'9999-12-31')&&v.start<=(x.end||'9999-12-31');
 readBrandCopies=()=>{const copias=[];for(const [i,entry] of rows.entries()){const alvos=entry.copiarPara();if(alvos===null)continue;const pre=rows.length>1?'Taxa '+(i+1)+': ':'';const M=t=>pre?pre+t:t[0].toUpperCase()+t.slice(1);if(!alvos.length)return M('escolha ao menos uma bandeira em Associações, ou desligue Vincular a outras bandeiras.');const v=entry.read();for(const id of alvos){const alvo=(financialGroups.bandeiras||[]).find(b=>b.id===id);if(!alvo)continue;const ja=[...(alvo.taxas||[]),...copias.filter(c=>c.alvo===alvo).map(c=>c.taxa)];if(ja.some(x=>sobrepoe(x,v)))return M('a bandeira '+formatName(alvo.name)+' já tem uma taxa com vigência e parcelas sobrepostas nesta modalidade para a mesma operadora.');copias.push({alvo,taxa:structuredClone(v)})}}return copias};
 readBrandFees=()=>{const values=[];for(const [i,{read}] of rows.entries()){const v=read();let problem='';
  if(!v.expenseId)problem='Selecione o Grupo de Despesa para classificar o abatimento.';else if(!v.start)problem='Informe o início da vigência.';else if(v.end&&v.end<v.start)problem='O fim deve ser igual ou posterior ao início.';else if(!v.mode||v.mode==='Selecione')problem='Selecione a modalidade.';else if((v.from&&!v.to)||(!v.from&&v.to)||(v.from&&(+v.from<1||+v.to<+v.from)))problem='Informe uma faixa válida de parcelas.';else if(v.advanceMode==='Taxa separada'&&(!v.advance||!v.period||v.period==='Selecione'))problem='Informe a taxa e a periodicidade da antecipação.';else if(v.advance&&v.advanceMode!=='Taxa separada')problem='Selecione Taxa separada para informar antecipação adicional.';
  if(!problem&&values.some(x=>sobrepoe(x,v)))problem='Há taxas com vigências e parcelas sobrepostas nesta modalidade para a mesma operadora.';
  if(!problem&&v.ativa){const f=faltaNaTaxa(v);if(f.length)problem='Para ficar Ativa, falta: '+f.join(', ')+'.'}
  if(problem)return (rows.length>1?'Taxa '+(i+1)+': ':'')+problem;values.push(v)}return values};
 }
 const actions=document.createElement('div');actions.className='actions';const save=button('Salvar',()=>{},'btn standard-form-action footer-save-accent acao-com-circulo');save.type='submit';save.insertAdjacentHTML('beforeend','<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>');const cancelarG=button('Cancelar',list,'btn ghost standard-form-action footer-cancel-accent acao-com-circulo');cancelarG.insertAdjacentHTML('beforeend','<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>');actions.append(cancelarG,save);form.append(actions);let operatorMachines=null;if(key==='operadoras')operatorMachines=window.CicluzOperadoraEtapas.montar({form,textoCustos:form.textoCustos,itensDespesa:itensDespesa,assocDespesa:{cor:groupConfig.despesas.color,sigla:groupConfig.despesas.code,nome:groupConfig.despesas.title},acoes:actions,nome:name,item});
 name.oninput=()=>{if(key==='computadores'&&parent){const at=name.selectionStart;name.value=name.value.toLocaleUpperCase('pt-BR');try{name.setSelectionRange(at,at)}catch{}}name.setCustomValidity('');refresh()};refresh();form.onsubmit=e=>{e.preventDefault();if(saleType&&!saleType.reportValidity())return;if(equip&&equip.value&&window.CicluzProducaoServico){const r=window.CicluzProducaoServico.definirNomeMaquina(equip.value,nomeMaq.value);if(!r.ok){nomeMaq.setCustomValidity(r.erro||'Não foi possível gravar o nome da máquina.');nomeMaq.reportValidity();nomeMaq.oninput=()=>nomeMaq.setCustomValidity('');return}}const next=formatName(name.value.trim(),parent);if(!next)return;const pool=parent?parent.children:financialGroups[key];if(pool.some(g=>g!==item&&normalized(g.name)===normalized(next))){name.setCustomValidity('Este nome já existe.');name.reportValidity();return}const fees=readOperatorFees();const taxas=readBrandFees();if(typeof taxas==='string'){erroTaxas.textContent=taxas;erroTaxas.scrollIntoView({block:'center'});return}const copias=readBrandCopies();if(typeof copias==='string'){erroTaxas.textContent=copias;erroTaxas.scrollIntoView({block:'center'});return}if(erroTaxas)erroTaxas.textContent='';const machines=operatorMachines?operatorMachines.lerMaquinas():null;if(machines&&machines.erro){form.irParaEtapa(1,machines.erro);return}const costs=operatorMachines?operatorMachines.lerCustos():null;if(costs&&costs.erro){form.irParaEtapa(2,costs.erro);return}const snapshot=structuredClone(financialGroups);const value={...{identityMode:identityMode.value,sigla:compactText(shortCode.value),color:chosenColor.value},...(fees?{fees}:{}),...(Array.isArray(taxas)?{taxas}:{}),...(machines?{maquinas:machines,custosMaquina:costs}:{}),name:next,active,icon:chosen,document:doc.value,...(valueKind?{valueKind:valueKind.value}:{}),...(horario?{computerId:item?.computerId||'',horarioId:horario.value,patrimonioId:equip.value,nomeHistorico:equip.value&&nomeHist.value!=='--'?nomeHist.value:'',aCegas:cegoSub.ativo}:{}),...(saleType?{saleTypeId:saleType.value}:{}),...(usaPat?{usaPatrimonio:usaPat.ativo}:{}),...(purpose?{purpose:purpose.value}:{})};if(item){Object.assign(item,value);const applyIds=value.valueKind?form.applySubsIds?.():null;if(applyIds?.size)for(const sub of item.children||[])if(applyIds.has(sub.id))sub.valueKind=value.valueKind}else pool.push({id:(crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')),...value,...(!parent?{children:[]}:{})});for(const {alvo,taxa} of copias)alvo.taxas=[...(alvo.taxas||[]),taxa];if(!persistGroups()){financialGroups=snapshot;return}if(copias.length&&window.CicluzComprasUI?.avisar)CicluzComprasUI.avisar('Taxa copiada para: '+[...new Set(copias.map(c=>formatName(c.alvo.name)))].join(', ')+'.');list()};box.append(form);if(window.CicluzComprasUI?.chipsDoSelect){for(const sel of [key!=='computadores'?doc:null,valueKind,identityMode,purpose])if(sel&&sel.isConnected)CicluzComprasUI.chipsDoSelect(sel)}window.CicluzComprasUI&&CicluzComprasUI.iconarLinhas(form);pintarRotulos();UXc.topoDoCartao(form);name.focus();
 }
 const selected=editId&&(financialGroups[key]||[]).find(t=>t.id===editId);if(selected)edit(selected,null);else list();
}
const baseOpenSection=openSection;openSection=function(...args){const v=document.getElementById('sector-view');window.CicluzComprasUI&&CicluzComprasUI.desfazerTopoDoCartao(v);v.querySelectorAll('.financial-expand-all,.view-alphabetize,.location-tool').forEach(b=>b.remove());v.classList.remove('financial-groups');v.style.removeProperty('--menu-accent');v.style.removeProperty('--panel-color');const r=baseOpenSection(...args);/* Todo submenu de sections (Cadastros Geral, Criar / Lançar, Relatórios, Pastas, API, Configurações…) no padrão de referência do Cadastros Geral (Rodrigo, 13/12/2026: as 3 telas do piloto viram a referência definitiva) */const piloto=args[2]==='tree'&&typeof sections!=='undefined'&&sections.some(x=>x[0]===args[0]&&x[1].includes(args[1]));v.classList.toggle('padrao-piloto',piloto);/* Menu no padrão de referência, com o Fixo / Solto na ponta direita da faixa (fora do .head, que transforma os botões dele em círculos) (Rodrigo, 13/12/2026) */const painel=v.querySelector(':scope > .panel');let fixar=painel&&painel.querySelector(':scope > .stepper-cartao-fixar');if(piloto&&painel&&!fixar&&window.CicluzStepper&&CicluzStepper.botaoFixar){fixar=CicluzStepper.botaoFixar(painel);painel.append(fixar)}if(piloto&&fixar)fixar.pintar();if(!piloto){if(fixar)fixar.remove();v.classList.remove('cabecalho-solto');if(v.dataset.soltoEscondeu){delete v.dataset.soltoEscondeu;v.classList.remove('people-top-hidden')}}return r};

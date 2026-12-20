// Lo escribe experimento/resumir.py a partir de experimento/resultados.
export const DATOS = {
 "arranque": {
  "kubernetes": {
   "segundos": {
    "mediana": 5.283,
    "desde": 4.256,
    "hasta": 6.325,
    "n": 10
   },
   "memoria_reposo_mib": {
    "mediana": 51.111,
    "desde": 50.898,
    "hasta": 51.234,
    "n": 10
   },
   "memoria_carga_mib": {
    "mediana": 52.684,
    "desde": 52.652,
    "hasta": 52.898,
    "n": 10
   }
  },
  "docker": {
   "segundos": {
    "mediana": 2.071,
    "desde": 1.667,
    "hasta": 3.066,
    "n": 10
   },
   "memoria_reposo_mib": {
    "mediana": 51.756,
    "desde": 51.434,
    "hasta": 51.863,
    "n": 10
   },
   "memoria_carga_mib": {
    "mediana": 52.561,
    "desde": 52.533,
    "hasta": 52.625,
    "n": 10
   }
  },
  "vm": {
   "segundos": {
    "mediana": 5.879,
    "desde": 5.56,
    "hasta": 6.565,
    "n": 10
   },
   "memoria_reposo_mib": {
    "mediana": 457.514,
    "desde": 453.201,
    "hasta": 460.719,
    "n": 10
   },
   "memoria_carga_mib": {
    "mediana": 457.551,
    "desde": 453.295,
    "hasta": 462.195,
    "n": 10
   }
  },
  "containerd": {
   "segundos": {
    "mediana": 0.724,
    "desde": 0.573,
    "hasta": 1.687,
    "n": 10
   },
   "memoria_reposo_mib": {
    "mediana": 51.145,
    "desde": 50.98,
    "hasta": 51.668,
    "n": 10
   },
   "memoria_carga_mib": {
    "mediana": 52.369,
    "desde": 52.346,
    "hasta": 52.379,
    "n": 10
   }
  },
  "docker-nucleo": {
   "segundos": {
    "mediana": 2.323,
    "desde": 1.574,
    "hasta": 2.607,
    "n": 10
   },
   "memoria_reposo_mib": {
    "mediana": 50.606,
    "desde": 50.539,
    "hasta": 50.734,
    "n": 10
   },
   "memoria_carga_mib": {
    "mediana": 52.412,
    "desde": 52.369,
    "hasta": 52.506,
    "n": 10
   }
  }
 },
 "carga": {
  "kubernetes|1": {
   "por_segundo": {
    "mediana": 1026.246,
    "desde": 1002.276,
    "hasta": 1028.595,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 0.898,
    "desde": 0.894,
    "hasta": 0.899,
    "n": 10
   },
   "p95_ms": {
    "mediana": 1.052,
    "desde": 1.051,
    "hasta": 1.057,
    "n": 10
   },
   "cpu_s": {
    "mediana": 7.674,
    "desde": 7.523,
    "hasta": 7.684,
    "n": 10
   }
  },
  "kubernetes|8": {
   "por_segundo": {
    "mediana": 647.533,
    "desde": 645.714,
    "hasta": 649.611,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 9.654,
    "desde": 9.571,
    "hasta": 9.72,
    "n": 10
   },
   "p95_ms": {
    "mediana": 31.44,
    "desde": 27.709,
    "hasta": 32.687,
    "n": 10
   },
   "cpu_s": {
    "mediana": 8.027,
    "desde": 8.014,
    "hasta": 8.035,
    "n": 10
   }
  },
  "docker|1": {
   "por_segundo": {
    "mediana": 1067.214,
    "desde": 1046.297,
    "hasta": 1077.044,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 0.851,
    "desde": 0.848,
    "hasta": 0.863,
    "n": 10
   },
   "p95_ms": {
    "mediana": 1.004,
    "desde": 0.998,
    "hasta": 1.027,
    "n": 10
   },
   "cpu_s": {
    "mediana": 7.738,
    "desde": 7.707,
    "hasta": 7.78,
    "n": 10
   }
  },
  "docker|8": {
   "por_segundo": {
    "mediana": 659.046,
    "desde": 656.392,
    "hasta": 662.033,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 9.167,
    "desde": 9.094,
    "hasta": 9.217,
    "n": 10
   },
   "p95_ms": {
    "mediana": 33.502,
    "desde": 33.439,
    "hasta": 33.551,
    "n": 10
   },
   "cpu_s": {
    "mediana": 8.023,
    "desde": 8.004,
    "hasta": 8.048,
    "n": 10
   }
  },
  "vm|1": {
   "por_segundo": {
    "mediana": 1009.693,
    "desde": 1007.524,
    "hasta": 1010.285,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 0.916,
    "desde": 0.912,
    "hasta": 0.921,
    "n": 10
   },
   "p95_ms": {
    "mediana": 1.081,
    "desde": 1.076,
    "hasta": 1.089,
    "n": 10
   },
   "cpu_s": {
    "mediana": 8.525,
    "desde": 8.507,
    "hasta": 8.545,
    "n": 10
   }
  },
  "vm|8": {
   "por_segundo": {
    "mediana": 1089.441,
    "desde": 1081.821,
    "hasta": 1096.886,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 7.001,
    "desde": 6.953,
    "hasta": 7.036,
    "n": 10
   },
   "p95_ms": {
    "mediana": 11.954,
    "desde": 11.837,
    "hasta": 12.018,
    "n": 10
   },
   "cpu_s": {
    "mediana": 8.601,
    "desde": 8.587,
    "hasta": 8.624,
    "n": 10
   }
  },
  "containerd|1": {
   "por_segundo": {
    "mediana": 1072.291,
    "desde": 1059.878,
    "hasta": 1081.15,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 0.858,
    "desde": 0.853,
    "hasta": 0.862,
    "n": 10
   },
   "p95_ms": {
    "mediana": 1.012,
    "desde": 1.004,
    "hasta": 1.03,
    "n": 10
   },
   "cpu_s": {
    "mediana": 7.708,
    "desde": 7.69,
    "hasta": 7.72,
    "n": 10
   }
  },
  "containerd|8": {
   "por_segundo": {
    "mediana": 654.474,
    "desde": 651.45,
    "hasta": 656.614,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 9.389,
    "desde": 9.372,
    "hasta": 9.425,
    "n": 10
   },
   "p95_ms": {
    "mediana": 33.731,
    "desde": 33.671,
    "hasta": 33.825,
    "n": 10
   },
   "cpu_s": {
    "mediana": 8.038,
    "desde": 8.02,
    "hasta": 8.042,
    "n": 10
   }
  },
  "docker-nucleo|1": {
   "por_segundo": {
    "mediana": 1122.049,
    "desde": 1113.742,
    "hasta": 1125.7,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 0.814,
    "desde": 0.81,
    "hasta": 0.817,
    "n": 10
   },
   "p95_ms": {
    "mediana": 0.952,
    "desde": 0.948,
    "hasta": 0.959,
    "n": 10
   },
   "cpu_s": {
    "mediana": 7.524,
    "desde": 7.505,
    "hasta": 7.542,
    "n": 10
   }
  },
  "docker-nucleo|8": {
   "por_segundo": {
    "mediana": 1221.8,
    "desde": 1216.211,
    "hasta": 1229.339,
    "n": 10
   },
   "mediana_ms": {
    "mediana": 4.955,
    "desde": 4.895,
    "hasta": 5.004,
    "n": 10
   },
   "p95_ms": {
    "mediana": 13.364,
    "desde": 13.285,
    "hasta": 13.392,
    "n": 10
   },
   "cpu_s": {
    "mediana": 7.747,
    "desde": 7.739,
    "hasta": 7.8,
    "n": 10
   }
  }
 },
 "escalado": {
  "4": {
   "por_segundo": {
    "mediana": 2332.579,
    "desde": 1742.154,
    "hasta": 2554.125,
    "n": 5
   },
   "p95_ms": {
    "mediana": 19.125,
    "desde": 14.546,
    "hasta": 24.667,
    "n": 5
   },
   "segundos_listas": {
    "mediana": 7.583,
    "desde": 5.418,
    "hasta": 12.842,
    "n": 5
   }
  },
  "1": {
   "por_segundo": {
    "mediana": 650.766,
    "desde": 646.584,
    "hasta": 652.355,
    "n": 5
   },
   "p95_ms": {
    "mediana": 43.801,
    "desde": 35.314,
    "hasta": 44.143,
    "n": 5
   },
   "segundos_listas": {
    "mediana": 5.361,
    "desde": 3.376,
    "hasta": 8.468,
    "n": 5
   }
  },
  "2": {
   "por_segundo": {
    "mediana": 1196.947,
    "desde": 1188.607,
    "hasta": 1273.256,
    "n": 5
   },
   "p95_ms": {
    "mediana": 33.545,
    "desde": 30.66,
    "hasta": 37.469,
    "n": 5
   },
   "segundos_listas": {
    "mediana": 5.7,
    "desde": 4.725,
    "hasta": 6.437,
    "n": 5
   }
  }
 },
 "fallos": 0.0,
 "equipo": {
  "fecha": "2026-12-20",
  "nucleo": "7.3.8-arch1-1",
  "cpu": "AMD Ryzen 5 3600 6-Core Processor",
  "hilos": "12",
  "docker": "29.10.2",
  "containerd": "v2.2.1",
  "kubernetes": "v1.35.1",
  "qemu": "10.0.0",
  "bloques": 10,
  "segundos_por_carga": 8,
  "semilla": 2014,
  "tamanos": {
   "vm_sistema_mb": 267.788288,
   "vm_aplicacion_mb": 374.784,
   "imagen_mb": 410.40634
  }
 }
};

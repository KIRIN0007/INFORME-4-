import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Entrena ID3 con perfiles ficticios y exporta el contrato que consume el navegador. */
public class ArbolPerfiles {
    private static final double TOLERANCIA = 1e-10;
    private static final List<String> PERFILES =
            List.of("Estrategia", "Creatividad", "Cooperación", "Reflejos");
    private static final List<Variable> VARIABLES = List.of(
            new Variable("presion", "¿Cómo quieres jugar?",
                    List.of(new Opcion("baja", "A mi ritmo"), new Opcion("alta", "Con presión"))),
            new Variable("equipo", "¿Con quién prefieres jugar?",
                    List.of(new Opcion("solo", "En solitario"), new Opcion("grupo", "En equipo"))),
            new Variable("meta", "¿Qué objetivo te atrae?",
                    List.of(new Opcion("resolver", "Resolver un reto"), new Opcion("construir", "Construir algo"),
                            new Opcion("resistir", "Resistir una ronda")))
    );

    private record Opcion(String id, String etiqueta) {}
    private record Variable(String id, String pregunta, List<Opcion> opciones) {}
    private record Ejemplo(Map<String, String> valores, String perfil) {}
    private record Nodo(String perfil, Variable variable, double ganancia, Map<String, Nodo> ramas) {
        String nombre() {
            return variable == null ? perfil : variable.id();
        }
    }

    public static void main(String[] args) throws IOException {
        if (args.length > 2) {
            throw new IllegalArgumentException("Uso: java java/ArbolPerfiles.java [entrada.csv] [salida.json]");
        }
        Path entrada = Path.of(args.length >= 1 ? args[0] : "java/perfiles.csv");
        Path salida = Path.of(args.length >= 2 ? args[1] : "public/data/modelo.json");

        List<Ejemplo> ejemplos = leerEjemplos(entrada);
        Nodo raiz = entrenar(ejemplos, VARIABLES);
        Files.writeString(salida, exportar(raiz, ejemplos.size()));

        List<String> recorrido = new ArrayList<>();
        preorden(raiz, recorrido);
        System.out.println("Preorden (raíz antes de sus ramas): " + String.join(" → ", recorrido));
        recorrido.clear();
        postorden(raiz, recorrido);
        System.out.println("Postorden (ramas antes de su raíz): " + String.join(" → ", recorrido));
        System.out.println("Ejemplos: " + ejemplos.size() + " · modelo exportado en " + salida);
    }

    private static List<Ejemplo> leerEjemplos(Path entrada) throws IOException {
        List<String> lineas = Files.readAllLines(entrada);
        if (lineas.isEmpty() || !lineas.get(0).equals("id;presion;equipo;meta;perfil;escenario")) {
            throw new IllegalArgumentException("Cabecera esperada: id;presion;equipo;meta;perfil;escenario");
        }
        List<Ejemplo> ejemplos = new ArrayList<>();
        Set<String> ids = new HashSet<>();
        for (int i = 1; i < lineas.size(); i++) {
            if (lineas.get(i).isBlank()) {
                continue;
            }
            String[] partes = lineas.get(i).split(";", -1);
            if (partes.length != 6 || partes[0].isBlank() || !ids.add(partes[0])
                    || !PERFILES.contains(partes[4]) || partes[5].isBlank()) {
                throw new IllegalArgumentException("Fila inválida: " + (i + 1));
            }
            Map<String, String> valores = new LinkedHashMap<>();
            for (int j = 0; j < VARIABLES.size(); j++) {
                Variable variable = VARIABLES.get(j);
                String valor = partes[j + 1];
                if (variable.opciones().stream().noneMatch(opcion -> opcion.id().equals(valor))) {
                    throw new IllegalArgumentException("Opción desconocida en fila " + (i + 1) + ": " + valor);
                }
                valores.put(variable.id(), valor);
            }
            ejemplos.add(new Ejemplo(valores, partes[4]));
        }
        if (ejemplos.isEmpty()) {
            throw new IllegalArgumentException("Agrega al menos un ejemplo después de la cabecera.");
        }
        return ejemplos;
    }

    private static Map<String, Integer> conteos(List<Ejemplo> ejemplos) {
        Map<String, Integer> resultado = new LinkedHashMap<>();
        PERFILES.forEach(perfil -> resultado.put(perfil, 0));
        ejemplos.forEach(ejemplo -> resultado.merge(ejemplo.perfil(), 1, Integer::sum));
        return resultado;
    }

    private static double entropia(List<Ejemplo> ejemplos) {
        return conteos(ejemplos).values().stream()
                .filter(cantidad -> cantidad > 0)
                .mapToDouble(cantidad -> (double) cantidad / ejemplos.size())
                .map(p -> -p * Math.log(p) / Math.log(2))
                .sum();
    }

    private static Map<String, List<Ejemplo>> separar(List<Ejemplo> ejemplos, Variable variable) {
        Map<String, List<Ejemplo>> grupos = new LinkedHashMap<>();
        variable.opciones().forEach(opcion -> grupos.put(opcion.id(), new ArrayList<>()));
        ejemplos.forEach(ejemplo -> grupos.get(ejemplo.valores().get(variable.id())).add(ejemplo));
        return grupos;
    }

    private static double ganancia(List<Ejemplo> ejemplos, Variable variable, double entropiaInicial) {
        return entropiaInicial - separar(ejemplos, variable).values().stream()
                .mapToDouble(grupo -> (double) grupo.size() / ejemplos.size() * entropia(grupo))
                .sum();
    }

    private static Nodo entrenar(List<Ejemplo> ejemplos, List<Variable> candidatas) {
        Map<String, Integer> conteos = conteos(ejemplos);
        // Con una frecuencia empatada se conserva el primer perfil del orden declarado.
        String perfil = PERFILES.stream().max(Comparator.comparingInt(conteos::get)).orElseThrow();
        double entropiaInicial = entropia(ejemplos);
        if (entropiaInicial <= TOLERANCIA || candidatas.isEmpty()) {
            return new Nodo(perfil, null, 0, Map.of());
        }

        Variable elegida = null;
        double mejorGanancia = TOLERANCIA;
        for (Variable candidata : candidatas) {
            double ganancia = ganancia(ejemplos, candidata, entropiaInicial);
            if (ganancia > mejorGanancia + TOLERANCIA) {
                mejorGanancia = ganancia;
                elegida = candidata;
            }
        }
        if (elegida == null) {
            return new Nodo(perfil, null, 0, Map.of());
        }

        List<Variable> restantes = new ArrayList<>(candidatas);
        restantes.remove(elegida);
        Map<String, Nodo> ramas = new LinkedHashMap<>();
        separar(ejemplos, elegida).forEach((valor, grupo) -> {
            Nodo hija = grupo.isEmpty() ? new Nodo(perfil, null, 0, Map.of()) : entrenar(grupo, restantes);
            ramas.put(valor, hija);
        });
        return new Nodo(perfil, elegida, mejorGanancia, ramas);
    }

    private static void preorden(Nodo nodo, List<String> recorrido) {
        recorrido.add(nodo.nombre());
        nodo.ramas().values().forEach(hija -> preorden(hija, recorrido));
    }

    private static void postorden(Nodo nodo, List<String> recorrido) {
        nodo.ramas().values().forEach(hija -> postorden(hija, recorrido));
        recorrido.add(nodo.nombre());
    }

    private static String exportar(Nodo raiz, int ejemplos) {
        List<String> variables = VARIABLES.stream().map(variable -> {
            String opciones = variable.opciones().stream()
                    .map(opcion -> json("value", opcion.id()) + ", " + json("label", opcion.etiqueta()))
                    .map(opcion -> "{ " + opcion + " }")
                    .reduce((a, b) -> a + ", " + b).orElseThrow();
            return "    { " + json("id", variable.id()) + ", " + json("label", variable.pregunta())
                    + ", \"options\": [" + opciones + "] }";
        }).toList();
        return "{\n  \"samples\": " + ejemplos + ",\n  \"features\": [\n"
                + String.join(",\n", variables) + "\n  ],\n  \"tree\": " + exportarNodo(raiz, "  ") + "\n}\n";
    }

    private static String exportarNodo(Nodo nodo, String sangria) {
        if (nodo.variable() == null) {
            return "{ " + json("label", nodo.perfil()) + " }";
        }
        String campo = sangria + "  ";
        String rama = campo + "  ";
        List<String> hijas = nodo.ramas().entrySet().stream()
                .map(entrada -> rama + comillas(entrada.getKey()) + ": " + exportarNodo(entrada.getValue(), rama))
                .toList();
        return "{\n" + campo + json("feature", nodo.variable().id()) + ",\n" + campo
                + "\"gain\": " + nodo.ganancia() + ",\n" + campo + json("fallback", nodo.perfil())
                + ",\n" + campo + "\"children\": {\n" + String.join(",\n", hijas) + "\n"
                + campo + "}\n" + sangria + "}";
    }

    private static String json(String clave, String valor) {
        return comillas(clave) + ": " + comillas(valor);
    }

    private static String comillas(String texto) {
        return "\"" + texto.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }
}

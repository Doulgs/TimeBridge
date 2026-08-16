package com.timebridge.integration;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TaskReferenceParserTests {
    @Test
    void parsesAlphanumericReferenceFromTitle() {
        var reference = TaskReferenceParser.parse("Revisar integração [GM-0000]", null);
        assertThat(reference.value()).isEqualTo("GM-0000");
        assertThat(reference.type()).isEqualTo("ALPHANUMERIC");
    }

    @Test
    void parsesNumericReferenceFromDescription() {
        var reference = TaskReferenceParser.parse("Reunião", "Relacionada à tarefa [00000]");
        assertThat(reference.value()).isEqualTo("00000");
        assertThat(reference.type()).isEqualTo("NUMERIC");
    }

    @Test
    void parsesUrlReference() {
        var reference = TaskReferenceParser.parse("[https://dominio.com/item/123]", null);
        assertThat(reference.value()).isEqualTo("https://dominio.com/item/123");
        assertThat(reference.type()).isEqualTo("URL");
    }

    @Test
    void classifiesUnknownBracketValue() {
        var reference = TaskReferenceParser.parse("Evento [sem tarefa]", null);
        assertThat(reference.value()).isEqualTo("sem tarefa");
        assertThat(reference.type()).isEqualTo("OTHER");
    }

    @Test
    void returnsEmptyReferenceWhenNoBracketsExist() {
        var reference = TaskReferenceParser.parse("Evento comum", "Sem referência");
        assertThat(reference.value()).isNull();
        assertThat(reference.type()).isNull();
    }
}

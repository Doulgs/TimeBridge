package com.timebridge.integration;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class TaskReferenceParser {
    private static final Pattern BRACKETS = Pattern.compile("\\[([^]]+)]");
    private static final Pattern URL = Pattern.compile("https?://\\S+", Pattern.CASE_INSENSITIVE);
    private static final Pattern ALPHANUMERIC = Pattern.compile("[A-Za-z]+-[A-Za-z0-9_-]+$");
    private static final Pattern NUMERIC = Pattern.compile("\\d+$");
    private TaskReferenceParser() {}

    public static Reference parse(String title, String description) {
        for (String text : new String[] { title, description }) {
            if (text == null) continue;
            Matcher matcher = BRACKETS.matcher(text);
            if (!matcher.find()) continue;
            String value = matcher.group(1).trim();
            if (URL.matcher(value).matches()) return new Reference(value, "URL");
            if (ALPHANUMERIC.matcher(value).matches()) return new Reference(value, "ALPHANUMERIC");
            if (NUMERIC.matcher(value).matches()) return new Reference(value, "NUMERIC");
            return new Reference(value, "OTHER");
        }
        return new Reference(null, null);
    }

    public record Reference(String value, String type) {}
}

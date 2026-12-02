package com.globetrotter.gateway.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.globetrotter.gateway.model.ChatMessage;
import com.globetrotter.gateway.model.Circuit;
import com.globetrotter.gateway.model.Place;
import com.globetrotter.gateway.payload.ChatMessageRequest;
import com.globetrotter.gateway.payload.ChatMessageResponse;
import com.globetrotter.gateway.repository.ChatMessageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiTravelAssistantService {

    private final ChatMessageRepository chatMessageRepository;
    private final CircuitService circuitService;
    private final PlaceService placeService;
    private final ObjectMapper objectMapper;
    private final AiModelRouterService aiModelRouterService;

    @Value("${app.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${app.gemini.model:gemini-1.5-flash}")
    private String geminiModel;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .build();

    public ChatMessageResponse processMessage(String userEmail, ChatMessageRequest request) {
        String sessionId = request.getSessionId();
        if (sessionId == null || sessionId.isBlank()) {
            sessionId = UUID.randomUUID().toString();
        }

        String userQuery = request.getMessage().trim();

        // 1. Persist User Message
        chatMessageRepository.save(ChatMessage.builder()
                .sessionId(sessionId)
                .userEmail(userEmail)
                .sender("user")
                .content(userQuery)
                .build());

        // 2. Fetch ground-truth context from high-speed in-memory Caffeine cache (<1ms)
        List<Circuit> circuits = circuitService.getAllActiveCircuits();
        List<Place> places = placeService.getAllActivePlaces();

        // 3. Generate grounded travel assistant guidance via multi-model router (5-min circuit breaker)
        AssistantResult result = callAiRouter(userQuery, circuits, places);

        if (result == null) {
            result = generateGroundedAnswer(userQuery, circuits, places);
        }

        // 4. Persist Assistant Reply
        chatMessageRepository.save(ChatMessage.builder()
                .sessionId(sessionId)
                .userEmail(userEmail)
                .sender("assistant")
                .content(result.reply)
                .build());

        return ChatMessageResponse.builder()
                .sessionId(sessionId)
                .reply(result.reply)
                .suggestions(result.suggestions)
                .timestamp(LocalDateTime.now())
                .build();
    }

    public List<ChatMessage> getChatHistory(String sessionId) {
        return chatMessageRepository.findBySessionIdOrderByTimestampAsc(sessionId);
    }

    private AssistantResult generateGroundedAnswer(String query, List<Circuit> circuits, List<Place> places) {
        String lower = query.toLowerCase();

        // Indic Language Fallback: Telugu
        if (lower.contains("telugu") || lower.contains("తెలుగు") || query.chars().anyMatch(c -> c >= 0x0C00 && c <= 0x0C7F)) {
            String reply = "**గ్లోబ్‌ట్రాటర్ ట్రావెల్ గైడ్**\n\n"
                    + "ఆంధ్రప్రదేశ్ మరియు తెలంగాణలోని ముఖ్యమైన రూట్లు:\n"
                    + "• **విశాఖపట్నం సర్క్యూట్**: కైలాసగిరి, ఆర్కే బీచ్, సబ్‌మెరైన్ మ్యూజియం, విమాన మ్యూజియం (₹299)\n"
                    + "• **అరకు & బొర్రా గుహలు**: గిరిజన మ్యూజియం, కాఫీ తోటలు, గుహలు (₹349)\n"
                    + "• **తిరుపతి సర్క్యూట్**: స్థానిక ఆలయాల దర్శనం (₹499)\n\n"
                    + "ఒకే క్యూఆర్ పాస్‌తో ఈ గేట్ల వద్ద ప్రవేశం పొందవచ్చు.";
            return new AssistantResult(reply, List.of(
                    "సబ్‌మెరైన్ మ్యూజియం సమయాలు ఏమిటి?",
                    "ఆర్కే బీచ్ వద్ద భోజనం ఎక్కడ లభిస్తుంది?",
                    "డిజిటల్ పాస్ ఎలా వాడాలి?"
            ));
        }

        // Indic Language Fallback: Hindi
        if (lower.contains("hindi") || lower.contains("हिन्दी") || query.chars().anyMatch(c -> c >= 0x0900 && c <= 0x097F)) {
            String reply = "**ग्लोबट्रॉटर यात्रा गाइड**\n\n"
                    + "आंध्र प्रदेश और तेलंगाना के प्रमुख रूट:\n"
                    + "• **विशाखापत्तनम सर्किट**: कैलासगिरि, आरके बीच, पनडुब्बी संग्रहालय (₹299)\n"
                    + "• **अराकू और बोर्रा गुफाएँ**: आदिवासी संग्रहालय और प्राकृतिक गुफाएँ (₹349)\n"
                    + "• **हैदराबाद सर्किट**: चारमीनार, गोलकोंडा किला, सालारजंग संग्रहालय (₹399)\n\n"
                    + "एक ही डिजिटल क्यूआर पास से प्रवेश मिलता है।";
            return new AssistantResult(reply, List.of(
                    "पनडुब्बी संग्रहालय का समय क्या है?",
                    "आरके बीच के पास भोजन कहाँ मिलेगा?",
                    "डिजिटल क्यूआर पास कैसे काम करता है?"
            ));
        }

        // Scenario 1: One-day trip / circuit recommendations
        if (lower.contains("one day") || lower.contains("1 day") || lower.contains("recommend") || lower.contains("best circuit") || lower.contains("which circuit")) {
            Optional<Circuit> vizagCircuit = circuits.stream()
                    .filter(c -> c.getTitle().toLowerCase().contains("heritage") || c.getTitle().toLowerCase().contains("vizag"))
                    .findFirst();

            String circuitName = vizagCircuit.map(Circuit::getTitle).orElse("Vizag Heritage Circuit");
            String circuitPrice = vizagCircuit.map(c -> "₹" + c.getDiscountedCircuitPrice()).orElse("₹499");

            String reply = "**1-Day Route: " + circuitName + "** (" + circuitPrice + " per person)\n\n"
                    + "1. **Kailasagiri Hilltop** (9:00 AM - 11:30 AM)\n"
                    + "2. **RK Beach Promenade** (12:00 PM - 1:30 PM)\n"
                    + "3. **INS Kurusura Submarine Museum** (2:30 PM - 4:00 PM)\n"
                    + "4. **TU 142 Aircraft Museum** (4:30 PM - 6:00 PM)\n\n"
                    + "Covered with one QR pass.";

            List<String> suggestions = List.of(
                    "What are Submarine Museum timings?",
                    "Where can I eat lunch near RK Beach?",
                    "How does the QR pass work?"
            );
            return new AssistantResult(reply, suggestions);
        }

        // Scenario 2: Timings / Hours inquiry
        if (lower.contains("timing") || lower.contains("hours") || lower.contains("open") || lower.contains("close")) {
            List<Place> matched = places.stream()
                    .filter(p -> lower.contains(p.getName().toLowerCase()) ||
                            (p.getDistrict() != null && lower.contains(p.getDistrict().toLowerCase().replace(" district", ""))))
                    .limit(8)
                    .toList();

            List<Place> displayPlaces = matched.isEmpty() ? places.stream().limit(8).toList() : matched;

            StringBuilder sb = new StringBuilder("**Attraction Hours:**\n\n");
            for (Place p : displayPlaces) {
                sb.append("• **").append(p.getName()).append("**: ")
                        .append(p.getOpeningTime()).append(" - ").append(p.getClosingTime())
                        .append(" (").append(p.getDistrict()).append(")\n");
            }
            if (matched.isEmpty()) {
                sb.append("\nAsk about a specific monument or district for exact timings.");
            }
            sb.append("\nTicket counters close 30 minutes before closing time.");

            return new AssistantResult(sb.toString(), List.of(
                    "Best time to visit Kailasagiri?",
                    "How do I reach Submarine Museum?",
                    "Vizag Heritage Circuit details"
            ));
        }

        // Scenario 3: How QR pass works
        if (lower.contains("qr") || lower.contains("pass") || lower.contains("ticket") || lower.contains("work")) {
            String reply = "**How the QR Pass Works:**\n\n"
                    + "1. Choose a route or attraction and confirm your visit date.\n"
                    + "2. Download or open your digital QR pass in the Passes tab.\n"
                    + "3. Show the QR code to gate staff at each checkpoint.";

            return new AssistantResult(reply, List.of(
                    "View route packages",
                    "Can one pass cover a group?",
                    "Check pass validity dates"
            ));
        }

        // Scenario 4: Food / Restaurants
        if (lower.contains("eat") || lower.contains("food") || lower.contains("restaurant") || lower.contains("lunch")) {
            String reply = "**Food Near Corridor Stops:**\n\n"
                    + "• **RK Beach & Museums**: Local Andhra thali, seafood stalls, and Haritha restaurant near the coast.\n"
                    + "• **Hyderabad Old City**: Irani chai with Osmania biscuits near Charminar and traditional dum biryani.";

            return new AssistantResult(reply, List.of(
                    "1-day plan with meal stops",
                    "Timing for Borra Caves",
                    "Photography rules at temples"
            ));
        }

        // Default Intelligent Fallback grounded with catalog summary
        String circuitTitles = circuits.stream().map(Circuit::getTitle).collect(Collectors.joining(", "));
        String reply = "**Globetrotter Travel Guide** (Andhra Pradesh & Telangana)\n\n"
                + "Active routes: **" + circuitTitles + "**.\n\n"
                + "Ask about monument timings, gate ticket prices, road routes, or local food.";

        return new AssistantResult(reply, List.of(
                "Best tour plan for a 1-day trip?",
                "What are the attraction timings?",
                "How does the digital QR pass work?"
        ));
    }

    private AssistantResult callAiRouter(String query, List<Circuit> circuits, List<Place> places) {
        try {
            StringBuilder context = new StringBuilder();
            context.append("LIVE CIRCUITS CATALOG:\n");
            for (Circuit c : circuits) {
                context.append("- ").append(c.getTitle())
                        .append(" (Price: ₹").append(c.getDiscountedCircuitPrice())
                        .append(", Validity: ").append(c.getValidityDays()).append(" days): ")
                        .append(c.getSummary()).append("\n");
            }
            // Filter places to keep context tight and avoid Groq TPM/timeout issues
            String lowerQuery = query.toLowerCase();
            List<Place> relevantPlaces = places.stream()
                    .filter(p -> lowerQuery.contains(p.getName().toLowerCase())
                            || (p.getDistrict() != null && lowerQuery.contains(p.getDistrict().toLowerCase()))
                            || (p.getCity() != null && lowerQuery.contains(p.getCity().toLowerCase()))
                            || (p.getCategory() != null && lowerQuery.contains(p.getCategory().toLowerCase())))
                    .limit(15)
                    .collect(Collectors.toList());

            if (relevantPlaces.isEmpty()) {
                relevantPlaces = places.stream().limit(12).collect(Collectors.toList());
            }

            context.append("\nFEATURED / RELEVANT ATTRACTIONS:\n");
            for (Place p : relevantPlaces) {
                context.append("- ").append(p.getName())
                        .append(" [").append(p.getDistrict() != null ? p.getDistrict() : p.getCity()).append("]")
                        .append(" (Hours: ").append(p.getOpeningTime() != null ? p.getOpeningTime() : "09:00 AM")
                        .append("-").append(p.getClosingTime() != null ? p.getClosingTime() : "06:00 PM")
                        .append(", Fee: ₹").append(p.getIndividualPrice()).append("): ")
                        .append(p.getDescription() != null && p.getDescription().length() > 100 
                                ? p.getDescription().substring(0, 100) + "..." : p.getDescription()).append("\n");
            }

            String systemPrompt = "You are a travel guide for Andhra Pradesh and Telangana.\n"
                    + "Help tourists plan trips, check temple and gate hours, find local food, and travel safely.\n"
                    + "STYLE RULES: Use short, plain English sentences. Never use exclamation marks or hype words like testament, delve, leverage, seamless, vibrant, tapestry, nestled, breathtaking, or curated.\n"
                    + "GROUND TRUTH:\n" + context + "\n\n"
                    + "Keep replies under 4 short sentences, then output 3 short follow-up questions in this exact format:\n"
                    + "SUGGESTIONS:\n"
                    + "- suggestion 1\n"
                    + "- suggestion 2\n"
                    + "- suggestion 3";

            String rawReply = aiModelRouterService.generateChat(systemPrompt, query);
            if (rawReply != null && !rawReply.isBlank()) {
                return parseGeminiOutput(rawReply);
            }
        } catch (Exception e) {
            log.warn("Multi-model AI router invocation failed ({}), falling back to offline matcher", e.getMessage());
        }
        return null;
    }

    private AssistantResult parseGeminiOutput(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }

        String reply = text;
        List<String> suggestions = new ArrayList<>();

        int suggestionsIdx = text.indexOf("SUGGESTIONS:");
        if (suggestionsIdx != -1) {
            reply = text.substring(0, suggestionsIdx).trim();
            String rawSuggestions = text.substring(suggestionsIdx + "SUGGESTIONS:".length()).trim();
            for (String line : rawSuggestions.split("\n")) {
                line = line.trim();
                if (line.startsWith("-") || line.startsWith("•") || line.startsWith("*")) {
                    String clean = line.replaceFirst("^[-•*]\\s*", "").trim();
                    if (!clean.isEmpty()) {
                        suggestions.add(clean);
                    }
                }
            }
        }

        if (suggestions.isEmpty()) {
            suggestions = List.of(
                    "Best circuit for a 1-day trip?",
                    "What are the attraction timings?",
                    "How does the QR circuit pass work?"
            );
        }

        return new AssistantResult(reply, suggestions);
    }

    private static class AssistantResult {
        final String reply;
        final List<String> suggestions;

        AssistantResult(String reply, List<String> suggestions) {
            this.reply = reply;
            this.suggestions = suggestions;
        }
    }
}

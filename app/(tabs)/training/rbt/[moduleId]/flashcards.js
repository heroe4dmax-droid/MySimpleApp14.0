import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";

import { auth } from "../../../../../config/firebase";
import { getUser } from "../../../../../services/userService";
import { getHero } from "../../../../../services/heroService";

/* 🔹 MODULE IMPORTS */
import module1 from "../../../../../config/trainingModules/rbt/module1.json";
import module2 from "../../../../../config/trainingModules/rbt/module2.json";
import module3 from "../../../../../config/trainingModules/rbt/module3.json";
import module4 from "../../../../../config/trainingModules/rbt/module4.json";
import module5 from "../../../../../config/trainingModules/rbt/module5.json";
import module6 from "../../../../../config/trainingModules/rbt/module6.json";

const MODULE_MAP = {
  "1": module1,
  "2": module2,
  "3": module3,
  "4": module4,
  "5": module5,
  "6": module6,
};

export default function Flashcards() {
  const { moduleId, tier = "novice", type = "fc" } = useLocalSearchParams();
  const router = useRouter();
  const moduleData = MODULE_MAP[String(moduleId)];

  const [completed, setCompleted] = useState({});
  const [answers, setAnswers] = useState({});
  const [feedback, setFeedback] = useState({});
  const [matches, setMatches] = useState({});
  const [hero, setHero] = useState(null);

  /* 🔹 LOAD HERO */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) return;
      const userDoc = await getUser(user.uid);
      if (!userDoc?.activeHeroId) return;
      const heroData = await getHero(user.uid, userDoc.activeHeroId);
      setHero(heroData);
    });
    return () => unsub();
  }, []);

  if (!moduleData) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Module not found.</Text>
      </View>
    );
  }

  /* 🔹 COLLECT EXERCISES */
  const sections = moduleData.sections?.[tier] ?? [];
  const exercises = sections
    .flatMap((s) => s.exercises || [])
    .filter((ex) => ex.type === type);

  /* 🔹 SUBMIT HANDLER (ALL TYPES) */
  function submitExercise(ex) {
    if (completed[ex.id]) return;

    // 🔹 MATCH
    if (ex.type === "match") {
      const allCorrect = ex.pairs.every(
        (p) => matches[p.left] === p.right
      );

      if (!allCorrect) {
        setFeedback((p) => ({
          ...p,
          [ex.id]: { ok: false, message: "❌ Incorrect matches" },
        }));
        return;
      }

      setCompleted((p) => ({ ...p, [ex.id]: true }));
      setFeedback((p) => ({
        ...p,
        [ex.id]: { ok: true, message: "✅ All pairs correct!" },
      }));
      return;
    }

    // 🔹 FC / FILL
    let correct = false;
    if (ex.type === "fc" || ex.type === "fill") {
      correct =
        answers[ex.id]?.trim().toLowerCase() ===
        ex.answer.trim().toLowerCase();
    }

    // 🔹 MC
    if (ex.type === "mc") {
      correct = answers[ex.id] === ex.correctIndex;
    }

    if (!correct) {
      setFeedback((p) => ({
        ...p,
        [ex.id]: { ok: false, message: "❌ Incorrect" },
      }));
      return;
    }

    setCompleted((p) => ({ ...p, [ex.id]: true }));
    setFeedback((p) => ({
      ...p,
      [ex.id]: { ok: true, message: "✅ Correct!" },
    }));
  }

  const allDone =
    exercises.length > 0 &&
    exercises.every((ex) => completed[ex.id]);

  return (
    <View style={{ flex: 1 }}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>
          {tier.toUpperCase()} · {type.toUpperCase()}
        </Text>
      </View>

      <ScrollView style={styles.container}>
        {exercises.map((ex) => (
          <View key={ex.id} style={styles.card}>
            <Text style={styles.cardId}>{ex.id}</Text>

            <Text style={styles.question}>
              {ex.question || ex.prompt}
            </Text>

            {/* FC / FILL */}
            {(ex.type === "fc" || ex.type === "fill") && (
              <TextInput
                style={styles.input}
                placeholder="Type your answer"
                value={answers[ex.id] || ""}
                onChangeText={(t) =>
                  setAnswers((p) => ({ ...p, [ex.id]: t }))
                }
              />
            )}

            {/* MC */}
            {ex.type === "mc" &&
              ex.options.map((opt, idx) => {
                const selected = answers[ex.id] === idx;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.option,
                      selected && styles.optionSelected,
                    ]}
                    onPress={() =>
                      setAnswers((p) => ({ ...p, [ex.id]: idx }))
                    }
                  >
                    <Text>{selected ? "✔ " : ""}{opt}</Text>
                  </TouchableOpacity>
                );
              })}

            {/* MATCH (Dropdown – Web Safe) */}
            {ex.type === "match" && (
              <View style={{ marginTop: 10 }}>
                {ex.pairs.map((pair, idx) => (
                  <View key={idx} style={styles.matchRow}>
                    <Text style={styles.matchLeft}>{pair.left}</Text>

                    <select
                      style={styles.matchSelect}
                      value={matches[pair.left] || ""}
                      onChange={(e) =>
                        setMatches((p) => ({
                          ...p,
                          [pair.left]: e.target.value,
                        }))
                      }
                    >
                      <option value="">Select</option>
                      {ex.pairs.map((p, i) => (
                        <option key={i} value={p.right}>
                          {p.right}
                        </option>
                      ))}
                    </select>
                  </View>
                ))}
              </View>
            )}

            {/* SUBMIT */}
            <TouchableOpacity
              style={[
                styles.submit,
                completed[ex.id] && styles.disabled,
              ]}
              disabled={completed[ex.id]}
              onPress={() => submitExercise(ex)}
            >
              <Text style={styles.submitText}>
                {completed[ex.id] ? "Completed" : "Submit"}
              </Text>
            </TouchableOpacity>

            {/* FEEDBACK */}
            {feedback[ex.id] && (
              <Text
                style={{
                  marginTop: 8,
                  color: feedback[ex.id].ok ? "green" : "red",
                }}
              >
                {feedback[ex.id].message}
              </Text>
            )}
          </View>
        ))}

        {allDone && (
          <TouchableOpacity
            style={styles.finish}
            onPress={() => {
              Alert.alert("Training Complete 🎉");
              router.back();
            }}
          >
            <Text style={styles.finishText}>Finish Training</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

/* 🔹 STYLES */
const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  error: { color: "red" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderBottomWidth: 1,
  },
  back: { color: "#2563eb" },
  title: { flex: 1, textAlign: "center", fontWeight: "bold" },

  container: { padding: 16 },
  card: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 14,
  },
  cardId: { fontSize: 11, color: "#666" },
  question: { fontSize: 15, fontWeight: "600", marginBottom: 8 },

  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },

  option: {
    borderWidth: 1,
    padding: 10,
    borderRadius: 8,
    marginTop: 6,
  },
  optionSelected: { backgroundColor: "#dbeafe" },

  matchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  matchLeft: { flex: 1, fontWeight: "600" },
  matchSelect: {
    flex: 1,
    padding: 6,
    borderRadius: 6,
  },

  submit: {
    marginTop: 10,
    backgroundColor: "#10b981",
    padding: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  submitText: { color: "#fff", fontWeight: "bold" },
  disabled: { backgroundColor: "#9ca3af" },

  finish: {
    backgroundColor: "#2563eb",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 20,
  },
  finishText: { color: "#fff", fontWeight: "bold" },
});


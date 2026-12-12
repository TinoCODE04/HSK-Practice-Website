import type { ZxcvbnFactory } from "@zxcvbn-ts/core";

export type PasswordStrength = {
  level: 1 | 2 | 3 | 4;
  label: "Weak" | "Fair" | "Strong" | "Very strong";
  hint: string;
};

let estimator: Promise<ZxcvbnFactory> | undefined;

function loadEstimator() {
  // Keep the dictionaries out of the initial login bundle. Only public word
  // lists are downloaded; password checks use in-memory inputs, with no request.
  return (estimator ??= Promise.all([
    import("@zxcvbn-ts/core"),
    import("@zxcvbn-ts/language-common"),
    import("@zxcvbn-ts/language-en"),
  ])
    .then(
      ([{ ZxcvbnFactory }, common, english]) =>
        new ZxcvbnFactory({
          dictionary: { ...common.dictionary, ...english.dictionary },
          graphs: common.adjacencyGraphs,
          translations: english.translations,
          maxLength: 128,
        }),
    )
    .catch((error: unknown) => {
      estimator = undefined;
      throw error;
    }));
}

export async function assessPasswordStrength(
  password: string,
  username = "",
  email = "",
): Promise<PasswordStrength | null> {
  if (!password) return null;
  if (password.length < 10)
    return { level: 1, label: "Weak", hint: "Use at least 10 characters." };

  const engine = await loadEstimator();
  const identity = [
    username.trim(),
    email.trim(),
    email.split("@")[0],
    ...username.split(/[\s_.-]+/),
    "hsk",
    "hskstudy",
  ].filter((value) => value.length >= 3);
  const { score, feedback } = engine.check(password, identity);
  const level = Math.max(1, score) as PasswordStrength["level"];
  const label = (["Weak", "Fair", "Strong", "Very strong"] as const)[level - 1];
  return {
    level,
    label,
    hint:
      score >= 3
        ? "Use a unique password you don’t use elsewhere."
        : feedback.warning ||
          feedback.suggestions[0] ||
          "Try a longer phrase with unrelated words.",
  };
}

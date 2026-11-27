/**
 * Controlled quiz authoring for contiguous lesson coverage, paired language
 * choices and explicit correct answers. Parent course state owns the edited quiz.
 */
import { Pressable, View } from "react-native";
import { useState } from "react";
import tw from "twrnc";
import { AppText, HeadingText, colors } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import {
  AdminCourse,
  AdminQuiz,
  lessonRange,
  resizeQuestions,
} from "@/features/admin/admin-model";
import { AdminButton, AdminConfirm, AdminNotice, AdminPair } from "./ui";
import AdminSelect from "./select-field";

export function AdminQuizEditor({
  quiz,
  course,
  onChange,
  disabled,
}: {
  quiz: AdminQuiz;
  course: AdminCourse;
  onChange: (quiz: AdminQuiz) => void;
  disabled: boolean;
}) {
  const { t, language, formatNumber } = useI18n();
  const [reduction, setReduction] = useState<{
    count: number;
    attemptSize?: number;
  } | null>(null);
  const bankSize = quiz.questions.length;
  const drawSize = quiz.attemptSize;
  const isBank = drawSize != null;
  const fixedCounts = [5, 10];
  // Incomplete fixed drafts can have fewer than five questions.
  if (!isBank && !fixedCounts.includes(bankSize)) fixedCounts.unshift(bankSize);
  const formats = [
    { value: "bank", label: t("adminRandomQuiz") },
    ...fixedCounts.map((count) => ({
      value: String(count),
      label: t("adminFixedQuiz", { count: formatNumber(count) }),
    })),
  ];
  const drawOptions = quiz.questions.map((_, index) => ({
    value: String(index + 1),
    label: formatNumber(index + 1),
  }));
  // Older saved banks may still be missing questions for their configured draw.
  if (isBank && drawSize > bankSize)
    drawOptions.push({ value: String(drawSize), label: formatNumber(drawSize) });
  const resize = (count: number, attemptSize?: number) =>
    onChange({
      ...quiz,
      attemptSize,
      questions: resizeQuestions(quiz.questions, count),
    });
  const options = [
    { value: "", label: t("adminSelectLesson") },
    ...course.lessons.map((lesson, i) => ({
      value: lesson.id,
      label: `${formatNumber(i + 1)}. ${(language === "bn" ? lesson.titleBn : lesson.title) || t("adminUntitled")}`,
    })),
  ];
  const first = quiz.lessonIds[0] ?? "";
  const last = quiz.lessonIds.at(-1) ?? "";
  // Compare stored coverage with the contiguous range in current lesson order.
  // Reordering/deleting lessons can make an existing group need author correction.
  const expected = lessonRange(course.lessons, first, last);
  const badRange =
    !quiz.lessonIds.length || expected.join("|") !== quiz.lessonIds.join("|");
  const setRange = (a: string, b: string) =>
    onChange({ ...quiz, lessonIds: lessonRange(course.lessons, a, b) });
  return (
    <View style={tw`gap-6`}>
      <AdminPair
        label={t("adminTitle")}
        value={quiz.title}
        valueBn={quiz.titleBn}
        disabled={disabled}
        onChange={(title, titleBn) => onChange({ ...quiz, title, titleBn })}
      />
      <View style={tw`flex-row flex-wrap gap-4`}>
        <AdminSelect
          label={t("adminFirstLesson")}
          value={first}
          options={options}
          disabled={disabled}
          onChange={(value) => setRange(value, last || value)}
        />
        <AdminSelect
          label={t("adminLastLesson")}
          value={last}
          options={options}
          disabled={disabled}
          onChange={(value) => setRange(first || value, value)}
        />
      </View>
      <View style={tw`flex-row flex-wrap gap-4`}>
        <AdminSelect
          label={t("adminQuizFormat")}
          value={isBank ? "bank" : String(bankSize)}
          disabled={disabled}
          options={formats}
          onChange={(value) => {
            if (value === "bank") {
              if (bankSize) onChange({ ...quiz, attemptSize: bankSize });
              else resize(1, 1);
              return;
            }
            const count = Number(value);
            if (count < bankSize) setReduction({ count });
            else resize(count);
          }}
        />
        {isBank ? (
          <AdminSelect
            label={t("adminAttemptSize")}
            value={String(drawSize)}
            options={drawOptions}
            disabled={disabled}
            onChange={(value) => onChange({ ...quiz, attemptSize: Number(value) })}
          />
        ) : null}
      </View>
      {isBank ? (
        <View style={tw`gap-3`}>
          <AppText style={tw`text-sm font-semibold`}>
            {t("adminBankSize")} · {formatNumber(bankSize)}
          </AppText>
          <View style={tw`flex-row flex-wrap gap-2`}>
            {[1, 5].map((count) => (
              <AdminButton
                key={count}
                label={t(count === 1 ? "adminAddQuestion" : "adminAddFiveQuestions")}
                testID={count === 1 ? "admin-add-question" : "admin-add-five-questions"}
                secondary
                small
                disabled={disabled}
                onPress={() => resize(bankSize + count, drawSize)}
              />
            ))}
            <AdminButton
              label={t("adminRemoveLastQuestion")}
              testID="admin-remove-last-question"
              secondary
              small
              disabled={disabled || bankSize <= drawSize}
              onPress={() => setReduction({ count: bankSize - 1, attemptSize: drawSize })}
            />
          </View>
        </View>
      ) : null}
      {badRange ? (
        <AdminNotice>
          <AppText style={tw`text-sm leading-6`}>
            {t("adminRangeWarning")}
          </AppText>
        </AdminNotice>
      ) : null}
      {quiz.questions.map((question, i) => (
        <View key={i} style={tw`border border-slate-200  p-4 gap-5`}>
          <HeadingText style={tw`text-base font-bold`}>
            {t("adminQuestion")} {formatNumber(i + 1)}
          </HeadingText>
          <AdminPair
            label={t("adminQuestion")}
            value={question.questionText}
            valueBn={question.questionBn}
            multiline
            disabled={disabled}
            onChange={(questionText, questionBn) =>
              onChange({
                ...quiz,
                questions: quiz.questions.map((q, n) =>
                  n === i ? { ...q, questionText, questionBn } : q,
                ),
              })
            }
          />
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={`${t("adminQuestion")} ${formatNumber(i + 1)} · ${t("adminCorrectAnswer")}`}
            style={tw`gap-5`}
          >
            {Array.from({ length: 4 }, (_, option) => (
              <View key={option} style={tw`gap-3`}>
                <AdminPair
                  label={`${t("adminOption")} ${formatNumber(option + 1)}`}
                  value={question.options[option] ?? ""}
                  valueBn={question.optionsBn[option] ?? ""}
                  disabled={disabled}
                  onChange={(a, b) => {
                    const en = [...question.options];
                    const bn = [...question.optionsBn];
                    en[option] = a;
                    bn[option] = b;
                    onChange({
                      ...quiz,
                      questions: quiz.questions.map((q, n) =>
                        n === i ? { ...q, options: en, optionsBn: bn } : q,
                      ),
                    });
                  }}
                />
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: question.answer === option,
                    disabled,
                  }}
                  disabled={disabled}
                  accessibilityLabel={`${t("adminCorrectAnswer")} · ${t("adminOption")} ${formatNumber(option + 1)}`}
                  style={tw`flex-row items-center self-start gap-2 py-1`}
                  onPress={() =>
                    onChange({
                      ...quiz,
                      questions: quiz.questions.map((q, n) =>
                        n === i ? { ...q, answer: option } : q,
                      ),
                    })
                  }
                >
                  <View
                    style={[
                      tw`rounded-full border-2 items-center justify-center`,
                      {
                        width: 20,
                        height: 20,
                        borderColor:
                          question.answer === option ? colors.urmi : "#94A3B8",
                      },
                    ]}
                  >
                    {question.answer === option ? (
                      <View
                        style={[
                          tw`rounded-full`,
                          {
                            width: 10,
                            height: 10,
                            backgroundColor: colors.urmi,
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                  <AppText style={tw`text-sm text-slate-600`}>
                    {t("adminCorrectAnswer")}
                  </AppText>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      ))}
      {reduction ? (
        <AdminConfirm
          title={t("adminReduceQuestions", {
            count: formatNumber(reduction.count),
          })}
          detail={t("adminReduceQuestionsDetail", {
            first: formatNumber(reduction.count + 1),
            last: formatNumber(quiz.questions.length),
          })}
          confirmLabel={t("adminDelete")}
          onCancel={() => setReduction(null)}
          onConfirm={() => {
            resize(reduction.count, reduction.attemptSize);
            setReduction(null);
          }}
        />
      ) : null}
    </View>
  );
}

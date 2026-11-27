namespace ElakarTechnician.Domain.Learning;

public static class QuizScoring
{
    // At 80%, at most one answer in five can be wrong. Matches quiz_pass_score in PostgreSQL.
    public static int PassScore(int questionCount) => questionCount - questionCount / 5;

    public static int CountCorrect(IEnumerable<int> correctAnswers, int[] selections) =>
        correctAnswers.Select((answer, index) => answer == selections[index] ? 1 : 0).Sum();

    public static bool HasPassed(int score, int questionCount) => score >= PassScore(questionCount);
}

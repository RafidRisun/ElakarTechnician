namespace ElakarTechnician.Api;

// Maps provider-owned course/progress/attempt operations. Every route derives
// its account from the provider session, including attempt reads and demo payment.
public static class LearningEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        api.MapPost("/attempts/{attempt:guid}/invoice", (Guid attempt, HttpContext context, BadgeInvoices invoices) =>
            invoices.CreateOrResume(SessionService.Current(context), attempt));
        api.MapGet("/me/invoices/{reference:long}", (long reference, HttpContext context, BadgeInvoices invoices) =>
            invoices.Get(SessionService.Current(context), reference));
        api.MapGet("/me/invoices", (HttpContext context, BadgeInvoices invoices) => invoices.List(SessionService.Current(context)));
        api.MapGet("/me/pending-badges", (HttpContext context, LearningQueries queries) =>
            queries.GetPendingBadges(SessionService.Current(context)));
        api.MapGet("/courses/{badge}", (string badge, HttpContext context, LearningQueries queries) =>
            queries.GetCourse(SessionService.Current(context), badge));
        api.MapPost("/courses/{badge}/lessons/{index:int}", (string badge, int index, string? revision, HttpContext context, LearningWorkflows learning) =>
            learning.CompleteLesson(SessionService.Current(context), badge, index, revision));
        api.MapPost("/courses/{badge}/quizzes/{quizId}/draw", (string badge, string quizId, string? revision, HttpContext context, LearningWorkflows learning) =>
            learning.StartQuizDraw(SessionService.Current(context), badge, quizId, revision));
        api.MapPost("/courses/{badge}/quizzes/{quizId}", (string badge, string quizId, AnswersRequest request, HttpContext context, LearningWorkflows learning) =>
            learning.SubmitQuizGroup(SessionService.Current(context), badge, quizId, request));
        // The original final-quiz route remains for schema 1 courses. Schema 2 clients
        // use the grouped quiz route so each lesson range can be checked separately.
        api.MapPost("/courses/{badge}/quiz", (string badge, AnswersRequest request, HttpContext context, LearningWorkflows learning) =>
            learning.SubmitLegacyQuiz(SessionService.Current(context), badge, request));
        api.MapGet("/attempts/{attempt:guid}", (Guid attempt, HttpContext context, LearningQueries queries) =>
            queries.GetAttempt(SessionService.Current(context), attempt));
        api.MapPost("/attempts/{attempt:guid}/pay-demo", (Guid attempt, DemoPaymentRequest request, HttpContext context, LearningWorkflows learning) =>
            learning.PayDemo(SessionService.Current(context), attempt, request));
    }
}

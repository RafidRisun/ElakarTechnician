using System.Text;
using System.Text.RegularExpressions;

namespace ElakarTechnician.Application.Courses;

public static partial class ConceptualLearning
{
    // Digits alone can be page labels, model identifiers and ordinary specifications.
    [GeneratedRegex(@"[=≠≈≤≥∑∫√]|\d\s*[+×÷*/−]\s*\d|\d\s*[xX]\s*\d|\d\s+-\s+\d|\b(?:formula(?:s|e)?|equation(?:s)?|arithmetic|calculate|calculation(?:s)?|compute|computations?|unit\s+conversion(?:s)?|work\s+out\s+the|how\s+many\s+\w+\s+(?:are\s+in|equal)|(?:add|subtract|multiply|divide|convert)\s+\d|solve\s+(?:for|the)|find\s+the\s+value)\b|সূত্র|সমীকরণ|গাণিতিক|হিস[াে]ব\s*কর|গণনা\s*কর|মান\s*নির্ণয়|একক\s*(?:পরিবর্তন|রূপান্তর)|সংখ্যা\s*গুণ", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Mathematics();

    public static bool ContainsMath(string? text) =>
        !string.IsNullOrEmpty(text) && Mathematics().IsMatch(text.Normalize(NormalizationForm.FormKC));
}

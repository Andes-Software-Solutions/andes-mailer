using Andes.Mailer.Common.Constants.Emails;
using Andes.Mailer.Common.Enums;

using FluentValidation;

namespace Andes.Mailer.Dto.Actions.Emails.Templates;

/// <summary>
/// Selects one page of a team's email templates.
/// </summary>
/// <param name="Search">Text the template's name or subject must contain, ignoring case, or <see langword="null"/> for every template.</param>
/// <param name="Sort">One of the enumeration values that specifies the order. The default is <see cref="EmailTemplateSorts.Name"/>.</param>
/// <param name="Page">The one-based page number. The default is 1.</param>
/// <param name="PageSize">The maximum number of templates on a page. The default is 25.</param>
public sealed record ListEmailTemplatesActionDto(string? Search = null, EmailTemplateSorts Sort = EmailTemplateSorts.Name, int Page = 1, int PageSize = 25);

/// <summary>
/// Validates a <see cref="ListEmailTemplatesActionDto"/>.
/// </summary>
public sealed class ListEmailTemplatesActionDtoValidator : AbstractValidator<ListEmailTemplatesActionDto>
{
    private const int MaxPageSize = 100;

    /// <summary>
    /// Initializes a new instance of the <see cref="ListEmailTemplatesActionDtoValidator"/> class.
    /// </summary>
    public ListEmailTemplatesActionDtoValidator()
    {
        RuleFor(a => a.Search).MaximumLength(EmailTemplateLimits.SearchMaxLength);
        RuleFor(a => a.Sort).IsInEnum();

        // Bounded so (Page - 1) * PageSize cannot overflow int.
        RuleFor(a => a.Page).InclusiveBetween(1, int.MaxValue / MaxPageSize);
        RuleFor(a => a.PageSize).InclusiveBetween(1, MaxPageSize);
    }
}

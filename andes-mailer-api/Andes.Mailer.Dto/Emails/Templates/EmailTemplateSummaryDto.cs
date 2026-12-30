namespace Andes.Mailer.Dto.Emails.Templates;

/// <summary>
/// Describes an email template in a list.
/// </summary>
/// <param name="Id">The template's id.</param>
/// <param name="Name">The name the team picks the template by.</param>
/// <param name="Subject">The subject.</param>
/// <param name="RecipientCount">The number of recipients across To, Cc, and Bcc.</param>
/// <param name="RecipientPreview">The first recipients' addresses, ordered by header (To, Cc, Bcc), then by the order they were entered.</param>
/// <param name="AttachmentCount">The number of attachments, including any still uploading or failed.</param>
/// <param name="DateCreated">The moment the template was created.</param>
/// <param name="DateModified">The moment the template last changed, or was created if it never changed.</param>
/// <param name="LastEditedByName">The full name of the user who last updated the template, or created it if it never changed, even after that user is deactivated.</param>
public sealed record EmailTemplateSummaryDto(
    Guid Id,
    string Name,
    string Subject,
    int RecipientCount,
    IReadOnlyList<string> RecipientPreview,
    int AttachmentCount,
    DateTimeOffset DateCreated,
    DateTimeOffset DateModified,
    string LastEditedByName);

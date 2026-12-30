namespace Andes.Mailer.Common.Enums;

/// <summary>
/// Specifies how a list of email templates is ordered.
/// </summary>
public enum EmailTemplateSorts
{
    /// <summary>
    /// By name, A to Z.
    /// </summary>
    Name = 1,

    /// <summary>
    /// By the moment each template last changed, or was created if it never did, newest first.
    /// </summary>
    LastEdited = 2,
}

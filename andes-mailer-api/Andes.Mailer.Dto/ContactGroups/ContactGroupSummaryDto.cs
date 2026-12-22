namespace Andes.Mailer.Dto.ContactGroups;

/// <summary>
/// Describes a contact group in a list, naming only its first few members.
/// </summary>
/// <param name="Id">The group's id.</param>
/// <param name="Name">The name.</param>
/// <param name="Description">The description, or <see langword="null"/> if there is none.</param>
/// <param name="MemberCount">The number of members.</param>
/// <param name="MemberPreview">The first members in the order they were entered: the display name, or the address for one outside the directory.</param>
/// <param name="CreatedByName">The full name of the user who created the group, even after that user is deactivated.</param>
/// <param name="DateCreated">The moment the group was created.</param>
/// <param name="DateModified">The moment the group last changed, or <see langword="null"/> if never.</param>
public sealed record ContactGroupSummaryDto(
    Guid Id,
    string Name,
    string? Description,
    int MemberCount,
    IReadOnlyList<string> MemberPreview,
    string CreatedByName,
    DateTimeOffset DateCreated,
    DateTimeOffset? DateModified);

namespace Andes.Mailer.Common.Constants.Users;

/// <summary>
/// Identifies the built-in user recorded on changes no person made, such as those of background jobs.
/// </summary>
/// <remarks>
/// Its row is stored deactivated, so the deactivation filter keeps it out of user lists, sign-in, permission checks, and teams.
/// </remarks>
public static class SystemUser
{
    /// <summary>
    /// The user's id, which no Entra account has.
    /// </summary>
    public static readonly Guid Id = new("00000000-0000-0000-0000-000000000001");

    /// <summary>
    /// The user's name, stored as the first name.
    /// </summary>
    public const string Name = "System";

    /// <summary>
    /// The user's email address, in a domain reserved to never receive mail.
    /// </summary>
    public const string Email = "system@andes-mailer.invalid";
}

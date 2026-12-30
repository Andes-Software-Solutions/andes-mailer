using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Andes.Mailer.Repository.Sql.Migrations;

/// <inheritdoc />
public partial class _20261224191920_AddSystemUser : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.InsertData(
            schema: "Core",
            table: "User",
            columns: new[] { "Id", "DateCreated", "DateDeactivated", "DateModified", "Email", "FirstName", "LastName" },
            values: new object[] { new Guid("00000000-0000-0000-0000-000000000001"), new DateTimeOffset(new DateTime(2026, 12, 24, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), new DateTimeOffset(new DateTime(2026, 12, 24, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), new DateTimeOffset(new DateTime(2026, 12, 24, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), "system@andes-mailer.invalid", "System", "" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DeleteData(
            schema: "Core",
            table: "User",
            keyColumn: "Id",
            keyValue: new Guid("00000000-0000-0000-0000-000000000001"));
    }
}

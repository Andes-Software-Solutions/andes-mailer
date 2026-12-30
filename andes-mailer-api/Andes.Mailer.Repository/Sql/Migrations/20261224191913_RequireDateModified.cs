using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Andes.Mailer.Repository.Sql.Migrations;

/// <inheritdoc />
public partial class _20261224191913_RequireDateModified : Migration
{
    private static readonly string[] _tables = ["User", "TeamMember", "Team", "EmailTemplateAttachment", "EmailTemplate", "EmailDelivery", "EmailAttachment", "Email", "ContactGroupMember", "ContactGroup"];

    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // By hand, in place of the scaffolded default of 0001-01-01: a row that never changed takes the moment it was created.
        foreach (var table in _tables)
        {
            migrationBuilder.Sql($"UPDATE [Core].[{table}] SET [DateModified] = [DateCreated] WHERE [DateModified] IS NULL;");
        }

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "User",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "TeamMember",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "Team",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "EmailTemplateAttachment",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "EmailTemplate",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "EmailDelivery",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "EmailAttachment",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "Email",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "ContactGroupMember",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "ContactGroup",
            type: "datetimeoffset",
            nullable: false,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset",
            oldNullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "User",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "TeamMember",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "Team",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "EmailTemplateAttachment",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "EmailTemplate",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "EmailDelivery",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "EmailAttachment",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "Email",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "ContactGroupMember",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");

        migrationBuilder.AlterColumn<DateTimeOffset>(
            name: "DateModified",
            schema: "Core",
            table: "ContactGroup",
            type: "datetimeoffset",
            nullable: true,
            oldClrType: typeof(DateTimeOffset),
            oldType: "datetimeoffset");
    }
}

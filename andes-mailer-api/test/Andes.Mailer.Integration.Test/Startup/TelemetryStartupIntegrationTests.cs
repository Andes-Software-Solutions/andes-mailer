using System.Net;

using Andes.Mailer.Integration.Test.TestInfrastructure;

using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

using OpenTelemetry.Instrumentation.AspNetCore;
using OpenTelemetry.Trace;

namespace Andes.Mailer.Integration.Test.Startup;

public sealed class TelemetryStartupIntegrationTests(SqlServerFixture fixture, AzuriteFixture azurite)
{
    private readonly SqlServerFixture _fixture = fixture;
    private readonly AzuriteFixture _azurite = azurite;

    [Theory]
    [InlineData("/health/live", false)]
    [InlineData("/health/ready", false)]
    [InlineData("/api/users/me", true)]
    public async Task RequestTracing_Path_TracesEverythingButHealthProbes(string path, bool traced)
    {
        await using var factory = new AndesMailerApiFactory(_fixture.ConnectionString, _azurite.ConnectionString);
        var options = factory.Services.GetRequiredService<IOptionsMonitor<AspNetCoreTraceInstrumentationOptions>>().CurrentValue;
        var context = new DefaultHttpContext();
        context.Request.Path = path;

        var filter = Assert.IsType<Func<HttpContext, bool>>(options.Filter);

        Assert.Equal(traced, filter(context));
    }

    [Fact]
    public async Task RequestTracing_CallerWithIpAddress_ExportsRequestTagsWithoutTheAddress()
    {
        var path = $"/api/{Guid.NewGuid():N}";
        using var processor = new RequestActivityProcessor(path);
        await using var factory = new AndesMailerApiFactory(
            _fixture.ConnectionString,
            _azurite.ConnectionString,

            // The distro adds this instrumentation only when it exports, and the suite never exports.
            configureTestServices: services => services.ConfigureOpenTelemetryTracerProvider(tracing => tracing
                .AddAspNetCoreInstrumentation()
                .AddProcessor(processor)));

        // Through the server, not a client: the in-memory server leaves the remote address empty, and then there is no tag to find.
        await factory.Server.SendAsync(
            context =>
            {
                context.Request.Method = HttpMethods.Get;
                context.Request.Path = path;
                context.Connection.RemoteIpAddress = IPAddress.Parse("203.0.113.7");
            },
            TestContext.Current.CancellationToken);
        var activity = await processor.Ended.WaitAsync(TimeSpan.FromSeconds(10), TestContext.Current.CancellationToken);

        Assert.Equal(HttpMethods.Get, activity.GetTagItem("http.request.method"));
        Assert.Equal(StatusCodes.Status401Unauthorized, activity.GetTagItem("http.response.status_code"));
        Assert.Distinct(activity.TagObjects.Select(tag => tag.Key));
        Assert.DoesNotContain(activity.TagObjects, tag => tag.Value?.ToString()?.Contains("203.0.113.7", StringComparison.Ordinal) == true);
    }
}

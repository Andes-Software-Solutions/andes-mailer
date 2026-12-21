using System.Diagnostics;

using OpenTelemetry;

namespace Andes.Mailer.Integration.Test.TestInfrastructure;

/// <summary>
/// Hands over the finished request activity of one path, as an exporter would see it.
/// </summary>
/// <remarks>
/// Tracing listens to the whole process, so hosts running side by side also see each other's requests; use a path no other test requests.
/// </remarks>
public sealed class RequestActivityProcessor(string path) : BaseProcessor<Activity>
{
    private readonly string _path = path;
    private readonly TaskCompletionSource<Activity> _ended = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public Task<Activity> Ended => _ended.Task;

    public override void OnEnd(Activity data)
    {
        if (data.Kind == ActivityKind.Server && data.GetTagItem("url.path") as string == _path)
        {
            _ended.TrySetResult(data);
        }
    }
}
